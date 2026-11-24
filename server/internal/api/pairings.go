package api

import (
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
}

// GET /v1/pairings — my students (provider) or my coaches (client).
func (s *Server) listPairings(w http.ResponseWriter, r *http.Request) {
	rows, err := s.DB.QueryContext(r.Context(),
		`SELECT p.id, u.id, u.display_name FROM pairings p
		 JOIN users u ON u.id = IF(p.provider_id = ?, p.client_id, p.provider_id)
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
		if err := rows.Scan(&p.ID, &p.UserID, &p.DisplayName); err != nil {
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

// DELETE /v1/pairings/{id} — either side may end it.
// TODO(bookings): cancel future bookings of this pair and notify the other side.
func (s *Server) endPairing(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(r, "id")
	if !ok {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	res, err := s.DB.ExecContext(r.Context(),
		`UPDATE pairings SET status = 'ended', ended_by = ?, ended_at = ?
		 WHERE id = ? AND status = 'active' AND (provider_id = ? OR client_id = ?)`,
		userID(r), s.now(), id, userID(r), userID(r))
	if err != nil {
		internal(w, err)
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeErr(w, http.StatusNotFound, "pairing_not_found")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
