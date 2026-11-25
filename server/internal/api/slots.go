package api

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"
)

type providerSettings struct {
	Title             string `json:"title"`
	RequireApproval   bool   `json:"require_approval"`
	CancelCutoffHours int    `json:"cancel_cutoff_hours"`
	HorizonDays       int    `json:"horizon_days"`
	Timezone          string `json:"timezone"`
}

type querier interface {
	QueryRowContext(ctx context.Context, q string, args ...any) *sql.Row
}

func loadSettings(ctx context.Context, q querier, providerID int64) (providerSettings, error) {
	var p providerSettings
	err := q.QueryRowContext(ctx, `SELECT title, require_approval, cancel_cutoff_hours, horizon_days, timezone
		FROM provider_settings WHERE user_id = ?`, providerID).
		Scan(&p.Title, &p.RequireApproval, &p.CancelCutoffHours, &p.HorizonDays, &p.Timezone)
	return p, err
}

func (p providerSettings) location() *time.Location {
	loc, err := time.LoadLocation(p.Timezone)
	if err != nil {
		return time.FixedZone("UTC+8", 8*3600)
	}
	return loc
}

// requireProvider returns 403 unless the caller onboarded as provider.
func (s *Server) requireProvider(w http.ResponseWriter, r *http.Request) bool {
	me, err := s.loadMe(r)
	if err != nil {
		internal(w, err)
		return false
	}
	if me.Role == nil || *me.Role != "provider" {
		writeErr(w, http.StatusForbidden, "provider_only")
		return false
	}
	return true
}

// GET /v1/provider/settings
func (s *Server) getSettings(w http.ResponseWriter, r *http.Request) {
	if !s.requireProvider(w, r) {
		return
	}
	p, err := loadSettings(r.Context(), s.DB, userID(r))
	if err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, p)
}

// PATCH /v1/provider/settings
func (s *Server) patchSettings(w http.ResponseWriter, r *http.Request) {
	if !s.requireProvider(w, r) {
		return
	}
	var in struct {
		Title             *string `json:"title"`
		RequireApproval   *bool   `json:"require_approval"`
		CancelCutoffHours *int    `json:"cancel_cutoff_hours"`
		HorizonDays       *int    `json:"horizon_days"`
	}
	if err := readJSON(r, &in); err != nil {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	p, err := loadSettings(r.Context(), s.DB, userID(r))
	if err != nil {
		internal(w, err)
		return
	}
	if in.Title != nil {
		t := strings.TrimSpace(*in.Title)
		if len([]rune(t)) > 20 {
			writeErr(w, http.StatusBadRequest, "invalid_title")
			return
		}
		p.Title = t
	}
	if in.RequireApproval != nil {
		p.RequireApproval = *in.RequireApproval
	}
	if in.CancelCutoffHours != nil {
		if *in.CancelCutoffHours < 0 || *in.CancelCutoffHours > 168 {
			writeErr(w, http.StatusBadRequest, "invalid_cancel_cutoff")
			return
		}
		p.CancelCutoffHours = *in.CancelCutoffHours
	}
	if in.HorizonDays != nil {
		// free plan limit (14) is enforced once subscriptions ship
		if *in.HorizonDays < 1 || *in.HorizonDays > 56 {
			writeErr(w, http.StatusBadRequest, "invalid_horizon")
			return
		}
		p.HorizonDays = *in.HorizonDays
	}
	if _, err := s.DB.ExecContext(r.Context(), `UPDATE provider_settings SET title = ?, require_approval = ?, cancel_cutoff_hours = ?, horizon_days = ?
		WHERE user_id = ?`, p.Title, p.RequireApproval, p.CancelCutoffHours, p.HorizonDays, userID(r)); err != nil {
		internal(w, err)
		return
	}
	if err := s.GenerateSlots(r.Context(), userID(r)); err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, p)
}

type template struct {
	ID          int64   `json:"id"`
	Weekday     int     `json:"weekday"`    // 0 = Sunday
	StartTime   string  `json:"start_time"` // "19:00"
	EndTime     string  `json:"end_time"`   // "22:00"
	SlotMinutes int     `json:"slot_minutes"`
	Location    *string `json:"location"`
}

func parseClock(s string) (time.Duration, bool) {
	t, err := time.Parse("15:04", s)
	if err != nil {
		return 0, false
	}
	return time.Duration(t.Hour())*time.Hour + time.Duration(t.Minute())*time.Minute, true
}

func (t template) validate() string {
	st, ok1 := parseClock(t.StartTime)
	en, ok2 := parseClock(t.EndTime)
	switch {
	case t.Weekday < 0 || t.Weekday > 6:
		return "invalid_weekday"
	case !ok1 || !ok2 || en <= st:
		return "invalid_time_range"
	case t.SlotMinutes < 15 || t.SlotMinutes > 240:
		return "invalid_slot_minutes"
	case time.Duration(t.SlotMinutes)*time.Minute > en-st:
		return "slot_longer_than_range"
	case t.Location != nil && len([]rune(*t.Location)) > 100:
		return "invalid_location"
	}
	return ""
}

// GET /v1/provider/templates
func (s *Server) listTemplates(w http.ResponseWriter, r *http.Request) {
	if !s.requireProvider(w, r) {
		return
	}
	rows, err := s.DB.QueryContext(r.Context(), `SELECT id, weekday, TIME_FORMAT(start_time, '%H:%i'), TIME_FORMAT(end_time, '%H:%i'), slot_minutes, location
		FROM slot_templates WHERE provider_id = ? AND active ORDER BY weekday, start_time`, userID(r))
	if err != nil {
		internal(w, err)
		return
	}
	defer rows.Close()
	out := []template{}
	for rows.Next() {
		var t template
		if err := rows.Scan(&t.ID, &t.Weekday, &t.StartTime, &t.EndTime, &t.SlotMinutes, &t.Location); err != nil {
			internal(w, err)
			return
		}
		out = append(out, t)
	}
	writeJSON(w, http.StatusOK, out)
}

// POST /v1/provider/templates
func (s *Server) createTemplate(w http.ResponseWriter, r *http.Request) {
	if !s.requireProvider(w, r) {
		return
	}
	var t template
	if err := readJSON(r, &t); err != nil {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	if t.SlotMinutes == 0 {
		t.SlotMinutes = 60
	}
	if code := t.validate(); code != "" {
		writeErr(w, http.StatusBadRequest, code)
		return
	}
	res, err := s.DB.ExecContext(r.Context(), `INSERT INTO slot_templates (provider_id, weekday, start_time, end_time, slot_minutes, location)
		VALUES (?, ?, ?, ?, ?, ?)`, userID(r), t.Weekday, t.StartTime, t.EndTime, t.SlotMinutes, t.Location)
	if err != nil {
		internal(w, err)
		return
	}
	t.ID, _ = res.LastInsertId()
	if err := s.GenerateSlots(r.Context(), userID(r)); err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, t)
}

// DELETE /v1/provider/templates/{id} — future open slots from it disappear; booked ones stay.
func (s *Server) deleteTemplate(w http.ResponseWriter, r *http.Request) {
	if !s.requireProvider(w, r) {
		return
	}
	id, ok := parseID(r, "id")
	if !ok {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	res, err := s.DB.ExecContext(r.Context(), `UPDATE slot_templates SET active = FALSE WHERE id = ? AND provider_id = ? AND active`, id, userID(r))
	if err != nil {
		internal(w, err)
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeErr(w, http.StatusNotFound, "template_not_found")
		return
	}
	if _, err := s.DB.ExecContext(r.Context(), `DELETE FROM slots WHERE template_id = ? AND status IN ('open','closed') AND start_at > ?
		AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.slot_id = slots.id)`, id, s.now()); err != nil {
		internal(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// GenerateSlots fills open slots from active templates up to the provider's horizon.
// Safe to run repeatedly: the (provider_id, start_at) unique key skips existing slots.
func (s *Server) GenerateSlots(ctx context.Context, providerID int64) error {
	p, err := loadSettings(ctx, s.DB, providerID)
	if err != nil {
		return err
	}
	loc := p.location()
	rows, err := s.DB.QueryContext(ctx, `SELECT id, weekday, TIME_FORMAT(start_time, '%H:%i'), TIME_FORMAT(end_time, '%H:%i'), slot_minutes, location
		FROM slot_templates WHERE provider_id = ? AND active`, providerID)
	if err != nil {
		return err
	}
	var tpls []template
	for rows.Next() {
		var t template
		if err := rows.Scan(&t.ID, &t.Weekday, &t.StartTime, &t.EndTime, &t.SlotMinutes, &t.Location); err != nil {
			rows.Close()
			return err
		}
		tpls = append(tpls, t)
	}
	rows.Close()

	now := s.now()
	localToday := now.In(loc)
	day0 := time.Date(localToday.Year(), localToday.Month(), localToday.Day(), 0, 0, 0, 0, loc)
	limit := now.Add(time.Duration(p.HorizonDays) * 24 * time.Hour)
	for d := 0; d <= p.HorizonDays; d++ {
		day := day0.AddDate(0, 0, d)
		for _, t := range tpls {
			if int(day.Weekday()) != t.Weekday {
				continue
			}
			st, _ := parseClock(t.StartTime)
			en, _ := parseClock(t.EndTime)
			step := time.Duration(t.SlotMinutes) * time.Minute
			for off := st; off+step <= en; off += step {
				start := time.Date(day.Year(), day.Month(), day.Day(), 0, 0, 0, 0, loc).Add(off)
				if !start.After(now) || start.After(limit) {
					continue
				}
				if _, err := s.DB.ExecContext(ctx, `INSERT IGNORE INTO slots (provider_id, template_id, start_at, end_at, location)
					VALUES (?, ?, ?, ?, ?)`, providerID, t.ID, start.UTC(), start.Add(step).UTC(), t.Location); err != nil {
					return fmt.Errorf("insert slot: %w", err)
				}
			}
		}
	}
	return nil
}

// POST /v1/provider/slots  {"start_at", "minutes", "location"?} — one-off extra slot.
func (s *Server) createSlot(w http.ResponseWriter, r *http.Request) {
	if !s.requireProvider(w, r) {
		return
	}
	var in struct {
		StartAt  time.Time `json:"start_at"`
		Minutes  int       `json:"minutes"`
		Location *string   `json:"location"`
	}
	if err := readJSON(r, &in); err != nil || !in.StartAt.After(s.now()) || in.Minutes < 15 || in.Minutes > 240 {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	start := in.StartAt.UTC().Truncate(time.Minute)
	res, err := s.DB.ExecContext(r.Context(), `INSERT INTO slots (provider_id, start_at, end_at, location) VALUES (?, ?, ?, ?)`,
		userID(r), start, start.Add(time.Duration(in.Minutes)*time.Minute), in.Location)
	if err != nil {
		if strings.Contains(err.Error(), "Duplicate") {
			writeErr(w, http.StatusConflict, "slot_exists")
			return
		}
		internal(w, err)
		return
	}
	id, _ := res.LastInsertId()
	writeJSON(w, http.StatusCreated, map[string]int64{"id": id})
}

// PATCH /v1/provider/slots/{id}  {"status": "open"|"closed"} — close or reopen one slot.
func (s *Server) patchSlot(w http.ResponseWriter, r *http.Request) {
	if !s.requireProvider(w, r) {
		return
	}
	id, ok := parseID(r, "id")
	var in struct {
		Status string `json:"status"`
	}
	if err := readJSON(r, &in); err != nil || !ok || (in.Status != "open" && in.Status != "closed") {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	from := "closed"
	if in.Status == "closed" {
		from = "open"
	}
	res, err := s.DB.ExecContext(r.Context(), `UPDATE slots SET status = ? WHERE id = ? AND provider_id = ? AND status = ? AND start_at > ?`,
		in.Status, id, userID(r), from, s.now())
	if err != nil {
		internal(w, err)
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeErr(w, http.StatusConflict, "slot_not_changeable")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type slotView struct {
	ID        int64     `json:"id"`
	StartAt   time.Time `json:"start_at"`
	EndAt     time.Time `json:"end_at"`
	Location  *string   `json:"location"`
	Available bool      `json:"available"`
	// provider view only
	Status     string  `json:"status,omitempty"`
	ClientName *string `json:"client_name,omitempty"`
	BookingID  *int64  `json:"booking_id,omitempty"`
	// client view only
	Mine bool `json:"mine,omitempty"`
	// the coach of another class I already have at this time
	ConflictWith *string `json:"conflict_with,omitempty"`
}

type busy struct {
	start, end time.Time
	with       string
}

// My active classes (with any coach) in a range, to mark slots that clash.
func (s *Server) clientBusy(ctx context.Context, me int64, from, to time.Time) ([]busy, error) {
	rows, err := s.DB.QueryContext(ctx, `SELECT s.start_at, s.end_at, u.display_name FROM bookings b
		JOIN slots s ON s.id = b.slot_id JOIN users u ON u.id = b.provider_id
		WHERE b.client_id = ? AND b.status IN ('pending_approval','booked','cancel_requested')
		  AND s.end_at > ? AND s.start_at < ?`, me, from, to)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []busy
	for rows.Next() {
		var b busy
		if err := rows.Scan(&b.start, &b.end, &b.with); err != nil {
			return nil, err
		}
		out = append(out, b)
	}
	return out, rows.Err()
}

func parseRange(r *http.Request, now time.Time) (time.Time, time.Time, bool) {
	from, to := now, now.Add(14*24*time.Hour)
	if v := r.URL.Query().Get("from"); v != "" {
		t, err := time.Parse(time.RFC3339, v)
		if err != nil {
			return from, to, false
		}
		from = t
	}
	if v := r.URL.Query().Get("to"); v != "" {
		t, err := time.Parse(time.RFC3339, v)
		if err != nil {
			return from, to, false
		}
		to = t
	}
	return from.UTC(), to.UTC(), to.After(from) && to.Sub(from) <= 62*24*time.Hour
}

// GET /v1/providers/{id}/slots?from&to — the weekly grid.
// A client sees only available/unavailable (never who booked); the provider sees everything.
func (s *Server) providerSlots(w http.ResponseWriter, r *http.Request) {
	pid, ok := parseID(r, "id")
	from, to, okRange := parseRange(r, s.now())
	if !ok || !okRange {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	me := userID(r)
	isProvider := me == pid
	if !isProvider {
		var n int
		if err := s.DB.QueryRowContext(r.Context(), `SELECT COUNT(*) FROM pairings WHERE provider_id = ? AND client_id = ? AND status = 'active'`, pid, me).Scan(&n); err != nil {
			internal(w, err)
			return
		}
		if n == 0 {
			writeErr(w, http.StatusForbidden, "not_paired")
			return
		}
	}
	p, err := loadSettings(r.Context(), s.DB, pid)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusNotFound, "provider_not_found")
		return
	} else if err != nil {
		internal(w, err)
		return
	}
	horizon := s.now().Add(time.Duration(p.HorizonDays) * 24 * time.Hour)
	var mineBusy []busy
	if !isProvider {
		if mineBusy, err = s.clientBusy(r.Context(), me, from, to.Add(24*time.Hour)); err != nil {
			internal(w, err)
			return
		}
	}
	rows, err := s.DB.QueryContext(r.Context(), `SELECT s.id, s.start_at, s.end_at, s.location, s.status, b.id, b.client_id, u.display_name
		FROM slots s
		LEFT JOIN bookings b ON b.slot_id = s.id AND b.status IN ('pending_approval','booked','cancel_requested','completed')
		LEFT JOIN users u ON u.id = b.client_id
		WHERE s.provider_id = ? AND s.start_at >= ? AND s.start_at < ?
		ORDER BY s.start_at`, pid, from, to)
	if err != nil {
		internal(w, err)
		return
	}
	defer rows.Close()
	out := []slotView{}
	for rows.Next() {
		var v slotView
		var status string
		var bookingID, clientID sql.NullInt64
		var clientName sql.NullString
		if err := rows.Scan(&v.ID, &v.StartAt, &v.EndAt, &v.Location, &status, &bookingID, &clientID, &clientName); err != nil {
			internal(w, err)
			return
		}
		v.Available = status == "open" && v.StartAt.After(s.now()) && !v.StartAt.After(horizon)
		if isProvider {
			v.Status = status
			if bookingID.Valid {
				v.BookingID = &bookingID.Int64
				v.ClientName = &clientName.String
			}
		} else {
			if status == "closed" {
				continue // not offered: the grid shows nothing there
			}
			v.Mine = clientID.Valid && clientID.Int64 == me
			if v.Mine {
				v.BookingID = &bookingID.Int64
			} else if v.Available {
				for _, b := range mineBusy {
					if b.start.Before(v.EndAt) && b.end.After(v.StartAt) {
						v.ConflictWith = &b.with
						break
					}
				}
			}
		}
		out = append(out, v)
	}
	writeJSON(w, http.StatusOK, out)
}
