package api

import (
	"database/sql"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"

	"github.com/derpyhsu/coach-booking/server/internal/auth"
)

const refreshTTL = 30 * 24 * time.Hour

var supportedLocales = map[string]bool{"zh-TW": true, "en": true}

type tokenResponse struct {
	AccessToken     string `json:"access_token"`
	RefreshToken    string `json:"refresh_token"`
	NeedsOnboarding bool   `json:"needs_onboarding"`
}

// POST /v1/auth/{provider}  {"id_token": "..."}
func (s *Server) login(w http.ResponseWriter, r *http.Request) {
	provider := chi.URLParam(r, "provider")
	v, ok := s.Verifiers[provider]
	if !ok {
		writeErr(w, http.StatusNotFound, "unknown_provider")
		return
	}
	var in struct {
		IDToken string `json:"id_token"`
	}
	if err := readJSON(r, &in); err != nil || in.IDToken == "" {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	id, err := v.Verify(r.Context(), in.IDToken)
	if err != nil {
		writeErr(w, http.StatusUnauthorized, "invalid_token")
		return
	}
	// "dev" identities are stored as google-like rows only in development
	stored := provider
	if provider == "dev" {
		stored = "google"
		id.Subject = "dev-" + id.Subject
	}

	tx, err := s.DB.BeginTx(r.Context(), nil)
	if err != nil {
		internal(w, err)
		return
	}
	defer tx.Rollback()

	var uid int64
	var role sql.NullString
	err = tx.QueryRowContext(r.Context(),
		`SELECT u.id, u.role FROM auth_identities a JOIN users u ON u.id = a.user_id
		 WHERE a.provider = ? AND a.subject = ? AND u.deleted_at IS NULL`, stored, id.Subject).Scan(&uid, &role)
	if errors.Is(err, sql.ErrNoRows) {
		name := strings.TrimSpace(id.Name)
		if utf8.RuneCountInString(name) > 50 {
			name = string([]rune(name)[:50])
		}
		res, err := tx.ExecContext(r.Context(), `INSERT INTO users (display_name, email) VALUES (?, NULLIF(?, ''))`, name, id.Email)
		if err != nil {
			internal(w, err)
			return
		}
		uid, _ = res.LastInsertId()
		if _, err := tx.ExecContext(r.Context(), `INSERT INTO auth_identities (user_id, provider, subject) VALUES (?, ?, ?)`, uid, stored, id.Subject); err != nil {
			internal(w, err)
			return
		}
	} else if err != nil {
		internal(w, err)
		return
	}

	resp, err := s.issueTokens(r, tx, uid)
	if err != nil {
		internal(w, err)
		return
	}
	if err := tx.Commit(); err != nil {
		internal(w, err)
		return
	}
	resp.NeedsOnboarding = !role.Valid
	writeJSON(w, http.StatusOK, resp)
}

func (s *Server) issueTokens(r *http.Request, tx *sql.Tx, uid int64) (tokenResponse, error) {
	access, err := s.Tokens.IssueAccess(uid, s.now())
	if err != nil {
		return tokenResponse{}, err
	}
	refresh, hash, err := auth.NewRefreshToken()
	if err != nil {
		return tokenResponse{}, err
	}
	if _, err := tx.ExecContext(r.Context(), `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)`,
		uid, hash, s.now().Add(refreshTTL)); err != nil {
		return tokenResponse{}, err
	}
	return tokenResponse{AccessToken: access, RefreshToken: refresh}, nil
}

// POST /v1/auth/refresh  {"refresh_token": "..."} — rotates the refresh token.
func (s *Server) refresh(w http.ResponseWriter, r *http.Request) {
	var in struct {
		RefreshToken string `json:"refresh_token"`
	}
	if err := readJSON(r, &in); err != nil || in.RefreshToken == "" {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	tx, err := s.DB.BeginTx(r.Context(), nil)
	if err != nil {
		internal(w, err)
		return
	}
	defer tx.Rollback()
	var id, uid int64
	var role sql.NullString
	err = tx.QueryRowContext(r.Context(),
		`SELECT t.id, t.user_id, u.role FROM refresh_tokens t JOIN users u ON u.id = t.user_id
		 WHERE t.token_hash = ? AND t.revoked_at IS NULL AND t.expires_at > ? AND u.deleted_at IS NULL
		 FOR UPDATE`, auth.HashToken(in.RefreshToken), s.now()).Scan(&id, &uid, &role)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusUnauthorized, "invalid_token")
		return
	} else if err != nil {
		internal(w, err)
		return
	}
	if _, err := tx.ExecContext(r.Context(), `UPDATE refresh_tokens SET revoked_at = ? WHERE id = ?`, s.now(), id); err != nil {
		internal(w, err)
		return
	}
	resp, err := s.issueTokens(r, tx, uid)
	if err != nil {
		internal(w, err)
		return
	}
	if err := tx.Commit(); err != nil {
		internal(w, err)
		return
	}
	resp.NeedsOnboarding = !role.Valid
	writeJSON(w, http.StatusOK, resp)
}

// POST /v1/auth/logout  {"refresh_token": "..."}
func (s *Server) logout(w http.ResponseWriter, r *http.Request) {
	var in struct {
		RefreshToken string `json:"refresh_token"`
	}
	if err := readJSON(r, &in); err != nil {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	if _, err := s.DB.ExecContext(r.Context(), `UPDATE refresh_tokens SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL`,
		s.now(), auth.HashToken(in.RefreshToken)); err != nil {
		internal(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type meResponse struct {
	ID          int64   `json:"id"`
	DisplayName string  `json:"display_name"`
	Role        *string `json:"role"`
	Locale      string  `json:"locale"`
}

func (s *Server) loadMe(r *http.Request) (meResponse, error) {
	var m meResponse
	var role sql.NullString
	err := s.DB.QueryRowContext(r.Context(), `SELECT id, display_name, role, locale FROM users WHERE id = ? AND deleted_at IS NULL`, userID(r)).
		Scan(&m.ID, &m.DisplayName, &role, &m.Locale)
	if role.Valid {
		m.Role = &role.String
	}
	return m, err
}

func (s *Server) getMe(w http.ResponseWriter, r *http.Request) {
	m, err := s.loadMe(r)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusUnauthorized, "unauthorized")
		return
	} else if err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, m)
}

func validName(n string) bool {
	n = strings.TrimSpace(n)
	c := utf8.RuneCountInString(n)
	return c >= 1 && c <= 50
}

// PATCH /v1/me  {"display_name"?, "locale"?}
func (s *Server) patchMe(w http.ResponseWriter, r *http.Request) {
	var in struct {
		DisplayName *string `json:"display_name"`
		Locale      *string `json:"locale"`
	}
	if err := readJSON(r, &in); err != nil {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	if in.DisplayName != nil {
		if !validName(*in.DisplayName) {
			writeErr(w, http.StatusBadRequest, "invalid_display_name")
			return
		}
		if _, err := s.DB.ExecContext(r.Context(), `UPDATE users SET display_name = ? WHERE id = ?`, strings.TrimSpace(*in.DisplayName), userID(r)); err != nil {
			internal(w, err)
			return
		}
	}
	if in.Locale != nil {
		if !supportedLocales[*in.Locale] {
			writeErr(w, http.StatusBadRequest, "invalid_locale")
			return
		}
		if _, err := s.DB.ExecContext(r.Context(), `UPDATE users SET locale = ? WHERE id = ?`, *in.Locale, userID(r)); err != nil {
			internal(w, err)
			return
		}
	}
	s.getMe(w, r)
}

// POST /v1/me/onboarding  {"display_name", "role": "provider"|"client", "locale"}
func (s *Server) onboarding(w http.ResponseWriter, r *http.Request) {
	var in struct {
		DisplayName string `json:"display_name"`
		Role        string `json:"role"`
		Locale      string `json:"locale"`
	}
	if err := readJSON(r, &in); err != nil {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	if !validName(in.DisplayName) {
		writeErr(w, http.StatusBadRequest, "invalid_display_name")
		return
	}
	if in.Role != "provider" && in.Role != "client" {
		writeErr(w, http.StatusBadRequest, "invalid_role")
		return
	}
	if in.Locale == "" {
		in.Locale = "zh-TW"
	}
	if !supportedLocales[in.Locale] {
		writeErr(w, http.StatusBadRequest, "invalid_locale")
		return
	}
	tx, err := s.DB.BeginTx(r.Context(), nil)
	if err != nil {
		internal(w, err)
		return
	}
	defer tx.Rollback()
	res, err := tx.ExecContext(r.Context(), `UPDATE users SET display_name = ?, role = ?, locale = ? WHERE id = ? AND role IS NULL`,
		strings.TrimSpace(in.DisplayName), in.Role, in.Locale, userID(r))
	if err != nil {
		internal(w, err)
		return
	}
	if n, _ := res.RowsAffected(); n == 0 {
		writeErr(w, http.StatusConflict, "already_onboarded")
		return
	}
	if in.Role == "provider" {
		if _, err := tx.ExecContext(r.Context(), `INSERT INTO provider_settings (user_id) VALUES (?)`, userID(r)); err != nil {
			internal(w, err)
			return
		}
		if _, err := tx.ExecContext(r.Context(), `INSERT INTO entitlements (user_id) VALUES (?)`, userID(r)); err != nil {
			internal(w, err)
			return
		}
	}
	if _, err := newInvite(r, tx, userID(r)); err != nil {
		internal(w, err)
		return
	}
	if err := tx.Commit(); err != nil {
		internal(w, err)
		return
	}
	s.getMe(w, r)
}

func parseID(r *http.Request, name string) (int64, bool) {
	id, err := strconv.ParseInt(chi.URLParam(r, name), 10, 64)
	return id, err == nil && id > 0
}
