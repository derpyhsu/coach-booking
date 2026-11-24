// Package booking holds the booking state machine: every rule about who may
// change a booking, when, and into what. It is pure (no database, no clock)
// so every rule can be unit tested; callers pass the current time in.
package booking

import (
	"errors"
	"strings"
	"time"
)

// Status is the lifecycle state of a booking.
type Status string

const (
	PendingApproval          Status = "pending_approval"           // provider must accept (optional mode)
	Booked                   Status = "booked"                     // confirmed
	CancelRequested          Status = "cancel_requested"           // client asked to cancel inside the cutoff
	ProviderCancelledUnacked Status = "provider_cancelled_unacked" // provider cancelled, client has not acknowledged yet
	Cancelled                Status = "cancelled"                  // final
	Completed                Status = "completed"                  // final
)

// Actor is who performs an action.
type Actor string

const (
	Provider Actor = "provider" // the coach / teacher
	Client   Actor = "client"   // the student
	System   Actor = "system"   // background jobs
)

// Action is something an actor tries to do to a booking.
type Action string

const (
	Approve              Action = "approve"                // provider accepts a pending booking
	Reject               Action = "reject"                 // provider declines a pending booking
	Cancel               Action = "cancel"                 // single cancel entry point for client and provider
	ApproveCancelRequest Action = "approve_cancel_request" // provider agrees to a late cancel
	RejectCancelRequest  Action = "reject_cancel_request"  // provider keeps the booking
	Ack                  Action = "ack"                    // client acknowledges a provider cancel
	Expire               Action = "expire"                 // system: pending booking not answered in time
	Complete             Action = "complete"               // system: class time has started
)

// SlotEffect says what happens to the time slot after a transition.
type SlotEffect int

const (
	SlotKeep    SlotEffect = iota // slot stays taken (or stays as it is)
	SlotRelease                   // slot becomes open for others again
	SlotConfirm                   // a held slot becomes booked
)

// Policy is the provider's configurable rules.
type Policy struct {
	CancelCutoff time.Duration // e.g. 24h: client cancels earlier than this need no approval
}

// Booking is the minimal view of a booking the rules need.
type Booking struct {
	Status  Status
	StartAt time.Time
}

// Transition is the result of a valid action.
type Transition struct {
	To     Status
	Slot   SlotEffect
	Notify Actor // who should be notified ("" = nobody)
}

var (
	ErrNotAllowed     = errors.New("action not allowed in current state")
	ErrReasonRequired = errors.New("a reason is required")
	ErrTooLate        = errors.New("class has already started")
)

// Apply decides the outcome of actor doing action on b at time now.
// It never mutates anything; the caller persists the result.
func Apply(b Booking, actor Actor, action Action, reason string, p Policy, now time.Time) (Transition, error) {
	hasReason := strings.TrimSpace(reason) != ""
	started := !now.Before(b.StartAt)

	switch b.Status {
	case PendingApproval:
		switch {
		case actor == Provider && action == Approve:
			if started {
				return Transition{}, ErrTooLate
			}
			return Transition{To: Booked, Slot: SlotConfirm, Notify: Client}, nil
		case actor == Provider && action == Reject:
			return Transition{To: Cancelled, Slot: SlotRelease, Notify: Client}, nil
		case actor == Client && action == Cancel:
			// withdrawing an unanswered request is always free
			return Transition{To: Cancelled, Slot: SlotRelease, Notify: Provider}, nil
		case actor == System && action == Expire:
			return Transition{To: Cancelled, Slot: SlotRelease, Notify: Client}, nil
		}

	case Booked:
		switch {
		case actor == Client && action == Cancel:
			if started {
				return Transition{}, ErrTooLate
			}
			if !now.After(b.StartAt.Add(-p.CancelCutoff)) {
				// before the cutoff: cancels immediately, reason optional
				return Transition{To: Cancelled, Slot: SlotRelease, Notify: Provider}, nil
			}
			// inside the cutoff: becomes a request the provider decides on
			if !hasReason {
				return Transition{}, ErrReasonRequired
			}
			return Transition{To: CancelRequested, Slot: SlotKeep, Notify: Provider}, nil
		case actor == Provider && action == Cancel:
			return providerCancel(started, hasReason)
		case actor == System && action == Complete:
			if !started {
				return Transition{}, ErrNotAllowed
			}
			return Transition{To: Completed, Slot: SlotKeep}, nil
		}

	case CancelRequested:
		switch {
		case actor == Provider && action == ApproveCancelRequest:
			return Transition{To: Cancelled, Slot: SlotRelease, Notify: Client}, nil
		case actor == Provider && action == RejectCancelRequest:
			return Transition{To: Booked, Slot: SlotKeep, Notify: Client}, nil
		case actor == Provider && action == Cancel:
			return providerCancel(started, hasReason)
		case actor == System && action == Complete:
			// an unanswered request keeps the booking
			if !started {
				return Transition{}, ErrNotAllowed
			}
			return Transition{To: Completed, Slot: SlotKeep}, nil
		}

	case ProviderCancelledUnacked:
		if actor == Client && action == Ack {
			return Transition{To: Cancelled, Slot: SlotKeep}, nil
		}
	}
	return Transition{}, ErrNotAllowed
}

func providerCancel(started, hasReason bool) (Transition, error) {
	if started {
		return Transition{}, ErrTooLate
	}
	if !hasReason {
		return Transition{}, ErrReasonRequired
	}
	// slot is freed at once so the provider can give it to someone else;
	// the client only acknowledges and cannot refuse
	return Transition{To: ProviderCancelledUnacked, Slot: SlotRelease, Notify: Client}, nil
}

// AllowedActions lists what actor can do right now, so the app shows the
// right buttons without duplicating rules. Reason checks are ignored here.
func AllowedActions(b Booking, actor Actor, p Policy, now time.Time) []Action {
	var out []Action
	for _, a := range []Action{Approve, Reject, Cancel, ApproveCancelRequest, RejectCancelRequest, Ack} {
		_, err := Apply(b, actor, a, "x", p, now)
		if err == nil {
			out = append(out, a)
		}
	}
	return out
}

// IsLateCancel tells the app whether the client's cancel would be a request
// (inside the cutoff) rather than an immediate cancel.
func IsLateCancel(b Booking, p Policy, now time.Time) bool {
	return b.Status == Booked && now.Before(b.StartAt) && now.After(b.StartAt.Add(-p.CancelCutoff))
}
