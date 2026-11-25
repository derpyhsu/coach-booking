package api

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/derpyhsu/coach-booking/server/internal/booking"
)

// approvalTimeout: a pending booking expires this long after it was made,
// or 2 hours before class, whichever comes first.
const approvalTimeout = 24 * time.Hour

// enqueue writes a notification for the background sender (same transaction as the change).
func (s *Server) enqueue(ctx context.Context, tx *sql.Tx, recipient int64, key string, payload map[string]any) error {
	b, _ := json.Marshal(payload)
	_, err := tx.ExecContext(ctx, `INSERT INTO outbox (kind, recipient_user_id, template_key, payload, run_after) VALUES ('push', ?, ?, ?, ?)`, recipient, key, b, s.now())
	return err
}

// POST /v1/bookings  {"slot_id"}
func (s *Server) createBooking(w http.ResponseWriter, r *http.Request) {
	var in struct {
		SlotID int64 `json:"slot_id"`
	}
	if err := readJSON(r, &in); err != nil || in.SlotID <= 0 {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	me := userID(r)
	ctx := r.Context()
	tx, err := s.DB.BeginTx(ctx, nil)
	if err != nil {
		internal(w, err)
		return
	}
	defer tx.Rollback()

	var providerID int64
	var startAt, endAt time.Time
	var status string
	err = tx.QueryRowContext(ctx, `SELECT provider_id, start_at, end_at, status FROM slots WHERE id = ? FOR UPDATE`, in.SlotID).Scan(&providerID, &startAt, &endAt, &status)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusNotFound, "slot_not_found")
		return
	} else if err != nil {
		internal(w, err)
		return
	}
	var paired int
	if err := tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM pairings WHERE provider_id = ? AND client_id = ? AND status = 'active'`, providerID, me).Scan(&paired); err != nil {
		internal(w, err)
		return
	}
	if paired == 0 {
		writeErr(w, http.StatusForbidden, "not_paired")
		return
	}
	p, err := loadSettings(ctx, tx, providerID)
	if err != nil {
		internal(w, err)
		return
	}
	now := s.now()
	if status != "open" || !startAt.After(now) || startAt.After(now.Add(time.Duration(p.HorizonDays)*24*time.Hour)) {
		writeErr(w, http.StatusConflict, "slot_unavailable")
		return
	}
	// a student with several coaches can't be in two classes at once
	var clash struct {
		name  string
		start time.Time
	}
	err = tx.QueryRowContext(ctx, `SELECT u.display_name, s.start_at FROM bookings b
		JOIN slots s ON s.id = b.slot_id JOIN users u ON u.id = b.provider_id
		WHERE b.client_id = ? AND b.status IN ('pending_approval','booked','cancel_requested')
		  AND s.start_at < ? AND s.end_at > ? LIMIT 1`, me, endAt, startAt).Scan(&clash.name, &clash.start)
	if err == nil {
		writeJSON(w, http.StatusConflict, map[string]any{"error": "time_conflict", "with": clash.name, "start_at": clash.start})
		return
	} else if !errors.Is(err, sql.ErrNoRows) {
		internal(w, err)
		return
	}
	slotStatus, bStatus, key := "booked", booking.Booked, "booking.created"
	if p.RequireApproval {
		slotStatus, bStatus, key = "held", booking.PendingApproval, "booking.needs_approval"
	}
	if _, err := tx.ExecContext(ctx, `UPDATE slots SET status = ? WHERE id = ?`, slotStatus, in.SlotID); err != nil {
		internal(w, err)
		return
	}
	res, err := tx.ExecContext(ctx, `INSERT INTO bookings (slot_id, provider_id, client_id, start_at, status, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
		in.SlotID, providerID, me, startAt, bStatus, s.now())
	if err != nil {
		internal(w, err)
		return
	}
	bid, _ := res.LastInsertId()
	if _, err := tx.ExecContext(ctx, `INSERT INTO booking_events (booking_id, actor_user_id, action, from_status, to_status) VALUES (?, ?, 'create', '', ?)`,
		bid, me, bStatus); err != nil {
		internal(w, err)
		return
	}
	if err := s.enqueue(ctx, tx, providerID, key, map[string]any{"booking_id": bid}); err != nil {
		internal(w, err)
		return
	}
	if err := tx.Commit(); err != nil {
		internal(w, err)
		return
	}
	s.writeBooking(w, r, bid, http.StatusCreated)
}

var actionByPath = map[string]booking.Action{
	"approve":                booking.Approve,
	"reject":                 booking.Reject,
	"cancel":                 booking.Cancel,
	"approve-cancel-request": booking.ApproveCancelRequest,
	"reject-cancel-request":  booking.RejectCancelRequest,
	"ack":                    booking.Ack,
}

// POST /v1/bookings/{id}/{action}  {"reason"?}
func (s *Server) bookingAction(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(r, "id")
	action, okA := actionByPath[chi.URLParam(r, "action")]
	if !ok || !okA {
		writeErr(w, http.StatusNotFound, "not_found")
		return
	}
	var in struct {
		Reason string `json:"reason"`
	}
	if r.ContentLength != 0 {
		if err := readJSON(r, &in); err != nil {
			writeErr(w, http.StatusBadRequest, "bad_request")
			return
		}
	}
	in.Reason = strings.TrimSpace(in.Reason)
	if len([]rune(in.Reason)) > 200 {
		writeErr(w, http.StatusBadRequest, "reason_too_long")
		return
	}
	me := userID(r)
	err := s.transition(r.Context(), id, &me, action, in.Reason)
	switch {
	case errors.Is(err, errNotFound):
		writeErr(w, http.StatusNotFound, "booking_not_found")
	case errors.Is(err, booking.ErrReasonRequired):
		writeErr(w, http.StatusBadRequest, "reason_required")
	case errors.Is(err, booking.ErrTooLate):
		writeErr(w, http.StatusConflict, "too_late")
	case errors.Is(err, booking.ErrNotAllowed):
		writeErr(w, http.StatusConflict, "not_allowed")
	case err != nil:
		internal(w, err)
	default:
		s.writeBooking(w, r, id, http.StatusOK)
	}
}

var errNotFound = errors.New("not found")

// transition applies one state-machine action inside a transaction.
// actorID nil means the system (background jobs).
func (s *Server) transition(ctx context.Context, id int64, actorID *int64, action booking.Action, reason string) error {
	tx, err := s.DB.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	var slotID, providerID, clientID int64
	var status string
	var startAt time.Time
	err = tx.QueryRowContext(ctx, `SELECT slot_id, provider_id, client_id, status, start_at FROM bookings WHERE id = ? FOR UPDATE`, id).
		Scan(&slotID, &providerID, &clientID, &status, &startAt)
	if errors.Is(err, sql.ErrNoRows) {
		return errNotFound
	} else if err != nil {
		return err
	}
	actor := booking.System
	if actorID != nil {
		switch *actorID {
		case providerID:
			actor = booking.Provider
		case clientID:
			actor = booking.Client
		default:
			return errNotFound
		}
	}
	p, err := loadSettings(ctx, tx, providerID)
	if err != nil {
		return err
	}
	b := booking.Booking{Status: booking.Status(status), StartAt: startAt}
	t, err := booking.Apply(b, actor, action, reason, booking.Policy{CancelCutoff: time.Duration(p.CancelCutoffHours) * time.Hour}, s.now())
	if err != nil {
		return err
	}

	var cancelReason any
	var cancelledBy any
	if action == booking.Cancel || action == booking.Reject {
		cancelReason, cancelledBy = nullIfEmpty(reason), actorID
	}
	if _, err := tx.ExecContext(ctx, `UPDATE bookings SET status = ?, version = version + 1,
		cancel_reason = COALESCE(?, cancel_reason), cancelled_by = COALESCE(?, cancelled_by) WHERE id = ?`,
		t.To, cancelReason, cancelledBy, id); err != nil {
		return err
	}
	switch t.Slot {
	case booking.SlotRelease:
		_, err = tx.ExecContext(ctx, `UPDATE slots SET status = 'open' WHERE id = ? AND status IN ('held','booked')`, slotID)
	case booking.SlotConfirm:
		_, err = tx.ExecContext(ctx, `UPDATE slots SET status = 'booked' WHERE id = ?`, slotID)
	}
	if err != nil {
		return err
	}
	if _, err := tx.ExecContext(ctx, `INSERT INTO booking_events (booking_id, actor_user_id, action, from_status, to_status, reason) VALUES (?, ?, ?, ?, ?, ?)`,
		id, actorID, action, status, t.To, nullIfEmpty(reason)); err != nil {
		return err
	}
	// a finished class uses one credit, when the coach tracks them; late
	// cancellations never get here, so they don't use one
	if t.To == booking.Completed {
		if err := useCredit(ctx, tx, s.now(), providerID, clientID, id); err != nil {
			return err
		}
	}
	if t.Notify != "" {
		to := clientID
		if t.Notify == booking.Provider {
			to = providerID
		}
		key := "booking." + string(action) + "." + string(t.To)
		if err := s.enqueue(ctx, tx, to, key, map[string]any{"booking_id": id, "reason": reason}); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func nullIfEmpty(s string) any {
	if s == "" {
		return nil
	}
	return s
}

type bookingView struct {
	ID             int64            `json:"id"`
	SlotID         int64            `json:"slot_id"`
	StartAt        time.Time        `json:"start_at"`
	EndAt          time.Time        `json:"end_at"`
	Location       *string          `json:"location"`
	Status         string           `json:"status"`
	CancelReason   *string          `json:"cancel_reason"`
	ProviderID     int64            `json:"provider_id"`
	ProviderName   string           `json:"provider_name"`
	ProviderTitle  string           `json:"provider_title"`
	ClientID       int64            `json:"client_id"`
	ClientName     string           `json:"client_name"`
	AllowedActions []booking.Action `json:"allowed_actions"`
	IsLateCancel   bool             `json:"is_late_cancel"`
}

const bookingSelect = `SELECT b.id, b.slot_id, b.start_at, s.end_at, s.location, b.status, b.cancel_reason,
	b.provider_id, pu.display_name, ps.title, ps.cancel_cutoff_hours, b.client_id, cu.display_name
	FROM bookings b JOIN slots s ON s.id = b.slot_id
	JOIN users pu ON pu.id = b.provider_id JOIN provider_settings ps ON ps.user_id = b.provider_id
	JOIN users cu ON cu.id = b.client_id `

func (s *Server) scanBookings(ctx context.Context, me int64, where string, args ...any) ([]bookingView, error) {
	rows, err := s.DB.QueryContext(ctx, bookingSelect+where, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []bookingView{}
	now := s.now()
	for rows.Next() {
		var v bookingView
		var cutoff int
		if err := rows.Scan(&v.ID, &v.SlotID, &v.StartAt, &v.EndAt, &v.Location, &v.Status, &v.CancelReason,
			&v.ProviderID, &v.ProviderName, &v.ProviderTitle, &cutoff, &v.ClientID, &v.ClientName); err != nil {
			return nil, err
		}
		actor := booking.Client
		if me == v.ProviderID {
			actor = booking.Provider
		}
		b := booking.Booking{Status: booking.Status(v.Status), StartAt: v.StartAt}
		pol := booking.Policy{CancelCutoff: time.Duration(cutoff) * time.Hour}
		v.AllowedActions = booking.AllowedActions(b, actor, pol, now)
		if v.AllowedActions == nil {
			v.AllowedActions = []booking.Action{}
		}
		v.IsLateCancel = actor == booking.Client && booking.IsLateCancel(b, pol, now)
		out = append(out, v)
	}
	return out, rows.Err()
}

func (s *Server) writeBooking(w http.ResponseWriter, r *http.Request, id int64, code int) {
	me := userID(r)
	list, err := s.scanBookings(r.Context(), me, `WHERE b.id = ? AND (b.provider_id = ? OR b.client_id = ?)`, id, me, me)
	if err != nil {
		internal(w, err)
		return
	}
	if len(list) == 0 {
		writeErr(w, http.StatusNotFound, "booking_not_found")
		return
	}
	writeJSON(w, code, list[0])
}

// GET /v1/bookings/{id}
func (s *Server) getBooking(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(r, "id")
	if !ok {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	s.writeBooking(w, r, id, http.StatusOK)
}

// GET /v1/bookings?from&to — my bookings in a range (week view, history).
func (s *Server) listBookings(w http.ResponseWriter, r *http.Request) {
	from, to, ok := parseRange(r, s.now())
	if !ok {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	me := userID(r)
	list, err := s.scanBookings(r.Context(), me, `WHERE (b.provider_id = ? OR b.client_id = ?) AND b.start_at >= ? AND b.start_at < ? ORDER BY b.start_at`,
		me, me, from, to)
	if err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

// GET /v1/today — the home screen.
// upcomingLimit caps the "coming up" list on the Today screen.
const upcomingLimit = 5

func (s *Server) today(w http.ResponseWriter, r *http.Request) {
	me := userID(r)
	ctx := r.Context()
	loc := providerSettings{Timezone: "Asia/Taipei"}.location()
	now := s.now()
	local := now.In(loc)
	dayStart := time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, loc).UTC()
	dayEnd := dayStart.Add(24 * time.Hour)

	todays, err := s.scanBookings(ctx, me, `WHERE (b.provider_id = ? OR b.client_id = ?) AND b.start_at >= ? AND b.start_at < ?
		AND b.status <> 'cancelled' ORDER BY b.start_at`, me, me, dayStart, dayEnd)
	if err != nil {
		internal(w, err)
		return
	}
	// things waiting for me: provider handles pending/cancel requests, client acks provider cancels
	pending, err := s.scanBookings(ctx, me, `WHERE ((b.provider_id = ? AND b.status IN ('pending_approval','cancel_requested'))
		OR (b.client_id = ? AND b.status = 'provider_cancelled_unacked')) AND b.start_at > ? ORDER BY b.start_at`, me, me, now.Add(-24*time.Hour))
	if err != nil {
		internal(w, err)
		return
	}
	// the next class that hasn't started yet (today or later), then a short
	// look ahead at the days after today
	next, err := s.scanBookings(ctx, me, `WHERE (b.provider_id = ? OR b.client_id = ?) AND b.start_at >= ?
		AND b.status IN ('pending_approval','booked','cancel_requested') ORDER BY b.start_at LIMIT 1`, me, me, now)
	if err != nil {
		internal(w, err)
		return
	}
	upcoming, err := s.scanBookings(ctx, me, `WHERE (b.provider_id = ? OR b.client_id = ?) AND b.start_at >= ?
		AND b.status IN ('pending_approval','booked','cancel_requested') ORDER BY b.start_at LIMIT ?`, me, me, dayEnd, upcomingLimit)
	if err != nil {
		internal(w, err)
		return
	}
	resp := map[string]any{"date": local.Format("2006-01-02"), "action_needed": pending, "today": todays, "next": nil, "upcoming": upcoming}
	if len(next) > 0 {
		resp["next"] = next[0]
	}
	writeJSON(w, http.StatusOK, resp)
}

// GET /v1/stats/monthly?months=6 — completed classes per month (Taipei time).
func (s *Server) monthlyStats(w http.ResponseWriter, r *http.Request) {
	me := userID(r)
	rows, err := s.DB.QueryContext(r.Context(), `SELECT DATE_FORMAT(CONVERT_TZ(start_at, '+00:00', '+08:00'), '%Y-%m') AS m, COUNT(*)
		FROM bookings WHERE (provider_id = ? OR client_id = ?) AND status = 'completed' AND start_at >= ?
		GROUP BY m ORDER BY m`, me, me, s.now().AddDate(0, -12, 0))
	if err != nil {
		internal(w, err)
		return
	}
	defer rows.Close()
	type month struct {
		Month string `json:"month"`
		Count int    `json:"count"`
	}
	out := []month{}
	for rows.Next() {
		var m month
		if err := rows.Scan(&m.Month, &m.Count); err != nil {
			internal(w, err)
			return
		}
		out = append(out, m)
	}
	writeJSON(w, http.StatusOK, out)
}

// RunJobs expires unanswered pending bookings, completes started classes and
// keeps slots generated. Called every minute from main.
// reminderLead is how long before a class the reminder goes out.
const reminderLead = time.Hour

func (s *Server) RunJobs(ctx context.Context) error {
	now := s.now()
	type item struct {
		id     int64
		action booking.Action
	}
	var items []item
	rows, err := s.DB.QueryContext(ctx, `SELECT id, IF(status = 'pending_approval', 'expire', 'complete') FROM bookings
		WHERE (status = 'pending_approval' AND (created_at <= ? OR start_at <= ?))
		   OR (status IN ('booked','cancel_requested') AND start_at <= ?)
		LIMIT 500`, now.Add(-approvalTimeout), now.Add(2*time.Hour), now)
	if err != nil {
		return err
	}
	for rows.Next() {
		var it item
		var a string
		if err := rows.Scan(&it.id, &a); err != nil {
			rows.Close()
			return err
		}
		it.action = booking.Action(a)
		items = append(items, it)
	}
	rows.Close()
	for _, it := range items {
		if err := s.transition(ctx, it.id, nil, it.action, ""); err != nil && !errors.Is(err, booking.ErrNotAllowed) {
			return err
		}
	}
	return s.sendReminders(ctx)
}

// sendReminders pushes "class in an hour" to both sides, once per booking.
func (s *Server) sendReminders(ctx context.Context) error {
	now := s.now()
	rows, err := s.DB.QueryContext(ctx, `SELECT id, provider_id, client_id FROM bookings
		WHERE status IN ('booked','cancel_requested') AND reminded_at IS NULL AND start_at > ? AND start_at <= ?
		LIMIT 500`, now, now.Add(reminderLead))
	if err != nil {
		return err
	}
	type due struct{ id, provider, client int64 }
	var list []due
	for rows.Next() {
		var d due
		if err := rows.Scan(&d.id, &d.provider, &d.client); err != nil {
			rows.Close()
			return err
		}
		list = append(list, d)
	}
	rows.Close()
	for _, d := range list {
		tx, err := s.DB.BeginTx(ctx, nil)
		if err != nil {
			return err
		}
		res, err := tx.ExecContext(ctx, `UPDATE bookings SET reminded_at = ? WHERE id = ? AND reminded_at IS NULL`, now, d.id)
		if err != nil {
			tx.Rollback()
			return err
		}
		if n, _ := res.RowsAffected(); n == 1 {
			for _, r := range []struct {
				to  int64
				key string
			}{{d.client, "booking.reminder.client"}, {d.provider, "booking.reminder.provider"}} {
				if err := s.enqueue(ctx, tx, r.to, r.key, map[string]any{"booking_id": d.id}); err != nil {
					tx.Rollback()
					return err
				}
			}
		}
		if err := tx.Commit(); err != nil {
			return err
		}
	}
	return nil
}

// GenerateAllSlots runs GenerateSlots for every provider (hourly).
func (s *Server) GenerateAllSlots(ctx context.Context) error {
	rows, err := s.DB.QueryContext(ctx, `SELECT user_id FROM provider_settings`)
	if err != nil {
		return err
	}
	var ids []int64
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			rows.Close()
			return err
		}
		ids = append(ids, id)
	}
	rows.Close()
	for _, id := range ids {
		if err := s.GenerateSlots(ctx, id); err != nil {
			return err
		}
	}
	return nil
}
