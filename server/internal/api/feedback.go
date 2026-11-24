package api

import (
	"context"
	"crypto/subtle"
	"database/sql"
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"
)

// The feedback inbox. A person writes from the app; we answer through the
// admin endpoints; they get a push and read the answer in the app. Deletion
// requests from the public web page land in the same inbox.

const maxFeedback = 2000 // characters per message

type feedbackMessage struct {
	FromTeam  bool      `json:"from_team"`
	Body      string    `json:"body"`
	CreatedAt time.Time `json:"created_at"`
}

type feedbackThread struct {
	ID        int64             `json:"id"`
	Kind      string            `json:"kind"`
	Status    string            `json:"status"`
	Unread    bool              `json:"unread"`
	CreatedAt time.Time         `json:"created_at"`
	UpdatedAt time.Time         `json:"updated_at"`
	UserID    *int64            `json:"user_id,omitempty"`
	UserName  *string           `json:"user_name,omitempty"`
	Account   *string           `json:"account,omitempty"`
	Contact   *string           `json:"contact,omitempty"`
	Platform  *string           `json:"platform,omitempty"`
	Messages  []feedbackMessage `json:"messages"`
}

func feedbackText(s string) (string, bool) {
	s = strings.TrimSpace(s)
	return s, s != "" && utf8.RuneCountInString(s) <= maxFeedback
}

// loadThreads reads threads (newest activity first) with their messages.
func (s *Server) loadThreads(ctx context.Context, where string, args ...any) ([]feedbackThread, error) {
	rows, err := s.DB.QueryContext(ctx, `SELECT t.id, t.kind, t.status, t.user_unread, t.created_at, t.updated_at,
		t.user_id, u.display_name, t.account, t.contact, t.platform
		FROM feedback_threads t LEFT JOIN users u ON u.id = t.user_id
		WHERE `+where+` ORDER BY t.updated_at DESC, t.id DESC LIMIT 200`, args...)
	if err != nil {
		return nil, err
	}
	list := []feedbackThread{}
	index := map[int64]int{}
	for rows.Next() {
		var t feedbackThread
		var uid sql.NullInt64
		var name, account, contact, platform sql.NullString
		if err := rows.Scan(&t.ID, &t.Kind, &t.Status, &t.Unread, &t.CreatedAt, &t.UpdatedAt, &uid, &name, &account, &contact, &platform); err != nil {
			rows.Close()
			return nil, err
		}
		if uid.Valid {
			t.UserID = &uid.Int64
		}
		t.UserName, t.Account, t.Contact, t.Platform = ptr(name), ptr(account), ptr(contact), ptr(platform)
		t.Messages = []feedbackMessage{}
		index[t.ID] = len(list)
		list = append(list, t)
	}
	rows.Close()
	if err := rows.Err(); err != nil || len(list) == 0 {
		return list, err
	}
	ids := make([]any, 0, len(list))
	for _, t := range list {
		ids = append(ids, t.ID)
	}
	mrows, err := s.DB.QueryContext(ctx, `SELECT thread_id, from_team, body, created_at FROM feedback_messages
		WHERE thread_id IN (?`+strings.Repeat(",?", len(ids)-1)+`) ORDER BY id`, ids...)
	if err != nil {
		return nil, err
	}
	defer mrows.Close()
	for mrows.Next() {
		var tid int64
		var m feedbackMessage
		if err := mrows.Scan(&tid, &m.FromTeam, &m.Body, &m.CreatedAt); err != nil {
			return nil, err
		}
		list[index[tid]].Messages = append(list[index[tid]].Messages, m)
	}
	return list, mrows.Err()
}

func ptr(v sql.NullString) *string {
	if !v.Valid {
		return nil
	}
	return &v.String
}

// newThread opens a thread with its first message.
func (s *Server) newThread(ctx context.Context, kind string, uid, account, contact, platform any, body string) (int64, error) {
	tx, err := s.DB.BeginTx(ctx, nil)
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	res, err := tx.ExecContext(ctx, `INSERT INTO feedback_threads (kind, user_id, account, contact, platform, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
		kind, uid, account, contact, platform, s.now(), s.now())
	if err != nil {
		return 0, err
	}
	id, _ := res.LastInsertId()
	if _, err := tx.ExecContext(ctx, `INSERT INTO feedback_messages (thread_id, from_team, body, created_at) VALUES (?, FALSE, ?, ?)`, id, body, s.now()); err != nil {
		return 0, err
	}
	return id, tx.Commit()
}

// GET /v1/me/feedback: my threads, with our answers.
func (s *Server) listMyFeedback(w http.ResponseWriter, r *http.Request) {
	list, err := s.loadThreads(r.Context(), `t.user_id = ?`, userID(r))
	if err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

// POST /v1/me/feedback  {"message", "platform"?}: starts a thread.
func (s *Server) postFeedback(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Message  string `json:"message"`
		Platform string `json:"platform"`
	}
	if err := readJSON(r, &in); err != nil {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	msg, ok := feedbackText(in.Message)
	if !ok {
		writeErr(w, http.StatusBadRequest, "invalid_feedback")
		return
	}
	var platform any
	if in.Platform == "ios" || in.Platform == "android" || in.Platform == "web" {
		platform = in.Platform
	}
	id, err := s.newThread(r.Context(), "feedback", userID(r), nil, nil, platform, msg)
	if err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, map[string]int64{"id": id})
}

// POST /v1/me/feedback/{id}/messages  {"message"}: writes back in my thread
// (it reopens if we had closed it).
func (s *Server) postFeedbackMessage(w http.ResponseWriter, r *http.Request) {
	me := userID(r)
	s.addMessage(w, r, &me)
}

// POST /v1/me/feedback/{id}/read: I have seen the answer.
func (s *Server) readFeedback(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(r, "id")
	if !ok {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	if _, err := s.DB.ExecContext(r.Context(), `UPDATE feedback_threads SET user_unread = FALSE WHERE id = ? AND user_id = ?`, id, userID(r)); err != nil {
		internal(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// addMessage appends to a thread. owner set: the writer, who may only touch
// their own threads. owner nil: the team, whose answer marks the thread
// unread and pushes to the writer.
func (s *Server) addMessage(w http.ResponseWriter, r *http.Request, owner *int64) {
	fromTeam := owner == nil
	id, ok := parseID(r, "id")
	if !ok {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	var in struct {
		Message string `json:"message"`
	}
	if err := readJSON(r, &in); err != nil {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	msg, ok := feedbackText(in.Message)
	if !ok {
		writeErr(w, http.StatusBadRequest, "invalid_feedback")
		return
	}
	ctx := r.Context()
	tx, err := s.DB.BeginTx(ctx, nil)
	if err != nil {
		internal(w, err)
		return
	}
	defer tx.Rollback()
	var uid sql.NullInt64
	q, args := `SELECT user_id FROM feedback_threads WHERE id = ?`, []any{id}
	if owner != nil {
		q, args = q+` AND user_id = ?`, append(args, *owner)
	}
	err = tx.QueryRowContext(ctx, q+` FOR UPDATE`, args...).Scan(&uid)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusNotFound, "feedback_not_found")
		return
	} else if err != nil {
		internal(w, err)
		return
	}
	if _, err := tx.ExecContext(ctx, `INSERT INTO feedback_messages (thread_id, from_team, body, created_at) VALUES (?, ?, ?, ?)`, id, fromTeam, msg, s.now()); err != nil {
		internal(w, err)
		return
	}
	if _, err := tx.ExecContext(ctx, `UPDATE feedback_threads SET status = 'open', user_unread = ?, updated_at = ? WHERE id = ?`, fromTeam, s.now(), id); err != nil {
		internal(w, err)
		return
	}
	if fromTeam && uid.Valid {
		// the answer itself stays off the lock screen
		if err := s.enqueue(ctx, tx, uid.Int64, "feedback.replied", map[string]any{"feedback_id": id}); err != nil {
			internal(w, err)
			return
		}
	}
	if err := tx.Commit(); err != nil {
		internal(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// ---- admin: answering (ADMIN_TOKEN) ----

// requireAdmin lets a request through with "Authorization: Bearer <ADMIN_TOKEN>".
// With no token configured, the admin endpoints do not exist.
func (s *Server) requireAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		tok, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		if s.AdminToken == "" {
			http.NotFound(w, r)
			return
		}
		if !ok || subtle.ConstantTimeCompare([]byte(tok), []byte(s.AdminToken)) != 1 {
			writeErr(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		next.ServeHTTP(w, r)
	})
}

// GET /v1/admin/feedback?status=open|closed|all
func (s *Server) adminListFeedback(w http.ResponseWriter, r *http.Request) {
	status := r.URL.Query().Get("status")
	where, args := `t.status = ?`, []any{"open"}
	switch status {
	case "closed":
		args[0] = "closed"
	case "all":
		where, args = `TRUE`, nil
	}
	list, err := s.loadThreads(r.Context(), where, args...)
	if err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, list)
}

// POST /v1/admin/feedback/{id}/reply  {"message"}
func (s *Server) adminReply(w http.ResponseWriter, r *http.Request) {
	s.addMessage(w, r, nil)
}

// POST /v1/admin/feedback/{id}/close: done; it reopens if they write again.
func (s *Server) adminClose(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(r, "id")
	if !ok {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	if _, err := s.DB.ExecContext(r.Context(), `UPDATE feedback_threads SET status = 'closed', updated_at = ? WHERE id = ?`, s.now(), id); err != nil {
		internal(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
