package booking

import (
	"errors"
	"testing"
	"time"
)

func TestApply(t *testing.T) {
	start := time.Date(2026, 11, 28, 12, 0, 0, 0, time.UTC) // 20:00 Taipei
	p := Policy{CancelCutoff: 24 * time.Hour}
	early := start.Add(-48 * time.Hour)                // well before cutoff
	atCutoff := start.Add(-24 * time.Hour)             // exactly at cutoff counts as "before"
	justLate := start.Add(-24*time.Hour + time.Second) // one second inside cutoff
	late := start.Add(-2 * time.Hour)
	after := start.Add(time.Minute)

	cases := []struct {
		name   string
		status Status
		actor  Actor
		action Action
		reason string
		now    time.Time
		want   Status
		slot   SlotEffect
		err    error
	}{
		// pending approval
		{"provider approves", PendingApproval, Provider, Approve, "", early, Booked, SlotConfirm, nil},
		{"provider approves after start", PendingApproval, Provider, Approve, "", after, "", 0, ErrTooLate},
		{"provider rejects", PendingApproval, Provider, Reject, "", early, Cancelled, SlotRelease, nil},
		{"client withdraws pending", PendingApproval, Client, Cancel, "", late, Cancelled, SlotRelease, nil},
		{"system expires pending", PendingApproval, System, Expire, "", late, Cancelled, SlotRelease, nil},
		{"client cannot approve", PendingApproval, Client, Approve, "", early, "", 0, ErrNotAllowed},

		// client cancels a booked class
		{"client early cancel, no reason", Booked, Client, Cancel, "", early, Cancelled, SlotRelease, nil},
		{"client cancel exactly at cutoff", Booked, Client, Cancel, "", atCutoff, Cancelled, SlotRelease, nil},
		{"client late cancel needs reason", Booked, Client, Cancel, "", justLate, "", 0, ErrReasonRequired},
		{"client late cancel whitespace reason", Booked, Client, Cancel, "   ", late, "", 0, ErrReasonRequired},
		{"client late cancel becomes request", Booked, Client, Cancel, "sick", justLate, CancelRequested, SlotKeep, nil},
		{"client cancel after start", Booked, Client, Cancel, "sick", after, "", 0, ErrTooLate},

		// provider cancels
		{"provider cancel needs reason", Booked, Provider, Cancel, "", early, "", 0, ErrReasonRequired},
		{"provider cancel frees slot", Booked, Provider, Cancel, "trial student", late, ProviderCancelledUnacked, SlotRelease, nil},
		{"provider cancel after start", Booked, Provider, Cancel, "x", after, "", 0, ErrTooLate},
		{"client acks provider cancel", ProviderCancelledUnacked, Client, Ack, "", late, Cancelled, SlotKeep, nil},
		{"client cannot cancel provider cancel", ProviderCancelledUnacked, Client, Cancel, "x", late, "", 0, ErrNotAllowed},
		{"provider cannot ack", ProviderCancelledUnacked, Provider, Ack, "", late, "", 0, ErrNotAllowed},

		// cancel request handling
		{"provider approves request", CancelRequested, Provider, ApproveCancelRequest, "", late, Cancelled, SlotRelease, nil},
		{"provider rejects request", CancelRequested, Provider, RejectCancelRequest, "", late, Booked, SlotKeep, nil},
		{"provider cancels during request", CancelRequested, Provider, Cancel, "x", late, ProviderCancelledUnacked, SlotRelease, nil},
		{"client cannot approve own request", CancelRequested, Client, ApproveCancelRequest, "", late, "", 0, ErrNotAllowed},
		{"unanswered request completes", CancelRequested, System, Complete, "", after, Completed, SlotKeep, nil},

		// completion
		{"complete at start", Booked, System, Complete, "", start, Completed, SlotKeep, nil},
		{"cannot complete early", Booked, System, Complete, "", late, "", 0, ErrNotAllowed},

		// terminal states
		{"cancelled is final", Cancelled, Client, Cancel, "x", early, "", 0, ErrNotAllowed},
		{"completed is final", Completed, Provider, Cancel, "x", early, "", 0, ErrNotAllowed},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got, err := Apply(Booking{Status: c.status, StartAt: start}, c.actor, c.action, c.reason, p, c.now)
			if c.err != nil {
				if !errors.Is(err, c.err) {
					t.Fatalf("err = %v, want %v", err, c.err)
				}
				return
			}
			if err != nil {
				t.Fatalf("unexpected err: %v", err)
			}
			if got.To != c.want || got.Slot != c.slot {
				t.Fatalf("got %s/%d, want %s/%d", got.To, got.Slot, c.want, c.slot)
			}
		})
	}
}

func TestAllowedActions(t *testing.T) {
	start := time.Date(2026, 11, 28, 12, 0, 0, 0, time.UTC)
	p := Policy{CancelCutoff: 24 * time.Hour}
	now := start.Add(-2 * time.Hour)

	got := AllowedActions(Booking{Status: CancelRequested, StartAt: start}, Provider, p, now)
	want := []Action{Cancel, ApproveCancelRequest, RejectCancelRequest}
	if len(got) != len(want) {
		t.Fatalf("got %v, want %v", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("got %v, want %v", got, want)
		}
	}

	if a := AllowedActions(Booking{Status: ProviderCancelledUnacked, StartAt: start}, Client, p, now); len(a) != 1 || a[0] != Ack {
		t.Fatalf("client on provider cancel: %v", a)
	}
}

func TestIsLateCancel(t *testing.T) {
	start := time.Date(2026, 11, 28, 12, 0, 0, 0, time.UTC)
	p := Policy{CancelCutoff: 24 * time.Hour}
	b := Booking{Status: Booked, StartAt: start}
	if IsLateCancel(b, p, start.Add(-25*time.Hour)) {
		t.Fatal("25h before should not be late")
	}
	if !IsLateCancel(b, p, start.Add(-1*time.Hour)) {
		t.Fatal("1h before should be late")
	}
}
