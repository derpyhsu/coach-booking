package api

import (
	"context"
	"database/sql"
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"

	"github.com/derpyhsu/coach-booking/server/internal/auth"
)

// newInvite revokes the user's current code and creates a new one.
func newInvite(r *http.Request, tx *sql.Tx, uid int64) (string, error) {
	if _, err := tx.ExecContext(r.Context(), `UPDATE invite_codes SET revoked_at = CURRENT_TIMESTAMP(3) WHERE owner_user_id = ? AND revoked_at IS NULL`, uid); err != nil {
		return "", err
	}
	for i := 0; i < 5; i++ {
		code, err := auth.NewInviteCode()
		if err != nil {
			return "", err
		}
		_, err = tx.ExecContext(r.Context(), `INSERT INTO invite_codes (owner_user_id, code) VALUES (?, ?)`, uid, code)
		if err == nil {
			return code, nil
		}
		// duplicate code is astronomically unlikely; retry a few times
	}
	return "", errors.New("could not create invite code")
}

type inviteResponse struct {
	Code string `json:"code"`
}

// GET /v1/me/invite — the code shown as "my QR".
func (s *Server) getInvite(w http.ResponseWriter, r *http.Request) {
	var code string
	err := s.DB.QueryRowContext(r.Context(), `SELECT code FROM invite_codes WHERE owner_user_id = ? AND revoked_at IS NULL`, userID(r)).Scan(&code)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusConflict, "needs_onboarding")
		return
	} else if err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, inviteResponse{Code: code})
}

// POST /v1/me/invite/reset — old QR stops working.
func (s *Server) resetInvite(w http.ResponseWriter, r *http.Request) {
	tx, err := s.DB.BeginTx(r.Context(), nil)
	if err != nil {
		internal(w, err)
		return
	}
	defer tx.Rollback()
	code, err := newInvite(r, tx, userID(r))
	if err != nil {
		internal(w, err)
		return
	}
	if err := tx.Commit(); err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, inviteResponse{Code: code})
}

type inviteOwner struct {
	UserID      int64  `json:"user_id"`
	DisplayName string `json:"display_name"`
	Role        string `json:"role"`
}

func (s *Server) findInvite(r *http.Request, code string) (inviteOwner, error) {
	var o inviteOwner
	err := s.DB.QueryRowContext(r.Context(),
		`SELECT u.id, u.display_name, u.role FROM invite_codes c JOIN users u ON u.id = c.owner_user_id
		 WHERE c.code = ? AND c.revoked_at IS NULL AND u.deleted_at IS NULL AND u.role IS NOT NULL`, code).
		Scan(&o.UserID, &o.DisplayName, &o.Role)
	return o, err
}

// GET /v1/invites/{code} — for the pairing confirmation screen.
func (s *Server) lookupInvite(w http.ResponseWriter, r *http.Request) {
	o, err := s.findInvite(r, chi.URLParam(r, "code"))
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusNotFound, "invite_not_found")
		return
	} else if err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, o)
}

// POST /v1/pairings  {"code": "..."} — works in both directions
// (client scans provider's QR, or provider scans client's QR).
func (s *Server) createPairing(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Code string `json:"code"`
	}
	if err := readJSON(r, &in); err != nil || in.Code == "" {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	me, err := s.loadMe(r)
	if err != nil {
		internal(w, err)
		return
	}
	if me.Role == nil {
		writeErr(w, http.StatusConflict, "needs_onboarding")
		return
	}
	other, err := s.findInvite(r, in.Code)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusNotFound, "invite_not_found")
		return
	} else if err != nil {
		internal(w, err)
		return
	}
	if other.UserID == me.ID {
		writeErr(w, http.StatusBadRequest, "cannot_pair_self")
		return
	}
	if other.Role == *me.Role {
		writeErr(w, http.StatusBadRequest, "same_role")
		return
	}
	providerID, clientID := me.ID, other.UserID
	if *me.Role == "client" {
		providerID, clientID = other.UserID, me.ID
	}
	// MVP: no student limit yet (entitlements check goes here later)
	_, err = s.DB.ExecContext(r.Context(),
		`INSERT INTO pairings (provider_id, client_id) VALUES (?, ?)
		 ON DUPLICATE KEY UPDATE status = 'active', ended_by = NULL, ended_at = NULL`, providerID, clientID)
	if err != nil {
		internal(w, err)
		return
	}
	s.listPairings(w, r)
}

type pairing struct {
	ID          int64  `json:"id"`
	UserID      int64  `json:"user_id"`
	DisplayName string `json:"display_name"`
	// The coach's booking rules, for a student's view (null for a coach's
	// list of students): shown before booking so nobody is surprised later.
	CancelCutoffHours *int  `json:"cancel_cutoff_hours,omitempty"`
	// classes left, when the coach tracks them (null otherwise)
	CreditsLeft *int `json:"credits_left"`
	RequireApproval   *bool `json:"require_approval,omitempty"`
}

// GET /v1/pairings — my students (provider) or my coaches (client).
func (s *Server) listPairings(w http.ResponseWriter, r *http.Request) {
	rows, err := s.DB.QueryContext(r.Context(),
		`SELECT p.id, u.id, u.display_name, ps.cancel_cutoff_hours, ps.require_approval, p.credits_left FROM pairings p
		 JOIN users u ON u.id = IF(p.provider_id = ?, p.client_id, p.provider_id)
		 LEFT JOIN provider_settings ps ON ps.user_id = u.id AND u.id = p.provider_id
		 WHERE (p.provider_id = ? OR p.client_id = ?) AND p.status = 'active' AND u.deleted_at IS NULL
		 ORDER BY u.display_name`, userID(r), userID(r), userID(r))
	if err != nil {
		internal(w, err)
		return
	}
	defer rows.Close()
	out := []pairing{}
	for rows.Next() {
		var p pairing
		if err := rows.Scan(&p.ID, &p.UserID, &p.DisplayName, &p.CancelCutoffHours, &p.RequireApproval, &p.CreditsLeft); err != nil {
			internal(w, err)
			return
		}
		out = append(out, p)
	}
	if err := rows.Err(); err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, out)
}

// DELETE /v1/pairings/{id} — either side may end it. Future bookings of the
// pair are cancelled, their slots reopened, and the other side is notified.
func (s *Server) endPairing(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(r, "id")
	if !ok {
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
	var providerID, clientID int64
	err = tx.QueryRowContext(ctx, `SELECT provider_id, client_id FROM pairings
		WHERE id = ? AND status = 'active' AND (provider_id = ? OR client_id = ?) FOR UPDATE`, id, me, me).Scan(&providerID, &clientID)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusNotFound, "pairing_not_found")
		return
	} else if err != nil {
		internal(w, err)
		return
	}
	n, err := s.closePairing(ctx, tx, id, providerID, clientID, me, "pairing_ended")
	if err != nil {
		internal(w, err)
		return
	}
	other := providerID
	if me == providerID {
		other = clientID
	}
	if err := s.enqueue(ctx, tx, other, "pairing.ended", map[string]any{"by": me, "cancelled_bookings": n}); err != nil {
		internal(w, err)
		return
	}
	if err := tx.Commit(); err != nil {
		internal(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// closePairing ends one active pairing and cancels its upcoming bookings
// (their slots reopen). action names the booking_events entry. Returns how
// many bookings were cancelled, for the push to the other side.
func (s *Server) closePairing(ctx context.Context, tx *sql.Tx, id, providerID, clientID, me int64, action string) (int, error) {
	if _, err := tx.ExecContext(ctx, `UPDATE pairings SET status = 'ended', ended_by = ?, ended_at = ? WHERE id = ?`, me, s.now(), id); err != nil {
		return 0, err
	}
	rows, err := tx.QueryContext(ctx, `SELECT id, slot_id, status FROM bookings WHERE provider_id = ? AND client_id = ?
		AND status IN ('pending_approval','booked','cancel_requested') AND start_at > ? FOR UPDATE`, providerID, clientID, s.now())
	if err != nil {
		return 0, err
	}
	type b struct {
		id, slot int64
		status   string
	}
	var list []b
	for rows.Next() {
		var x b
		if err := rows.Scan(&x.id, &x.slot, &x.status); err != nil {
			rows.Close()
			return 0, err
		}
		list = append(list, x)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return 0, err
	}
	for _, x := range list {
		if _, err := tx.ExecContext(ctx, `UPDATE bookings SET status = 'cancelled', cancelled_by = ?, version = version + 1 WHERE id = ?`, me, x.id); err != nil {
			return 0, err
		}
		if _, err := tx.ExecContext(ctx, `UPDATE slots SET status = 'open' WHERE id = ? AND status IN ('held','booked')`, x.slot); err != nil {
			return 0, err
		}
		if _, err := tx.ExecContext(ctx, `INSERT INTO booking_events (booking_id, actor_user_id, action, from_status, to_status) VALUES (?, ?, ?, ?, 'cancelled')`,
			x.id, me, action, x.status); err != nil {
			return 0, err
		}
	}
	return len(list), nil
}
