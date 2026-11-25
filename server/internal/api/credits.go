package api

import (
	"context"
	"database/sql"
	"errors"
	"net/http"
	"strings"
	"time"
)

// Class credits: optional, per pairing. The coach sets a number ("10 堂"),
// each finished class uses one, and the coach can adjust it with a note
// (a class paid in cash, a cancellation they forgave). No money moves.

type creditEntry struct {
	Kind      string     `json:"kind"` // set | adjust | class | off
	Delta     int        `json:"delta"`
	Balance   *int       `json:"balance"`
	Note      *string    `json:"note"`
	ClassAt   *time.Time `json:"class_at"` // the class that used it (kind=class)
	CreatedAt time.Time  `json:"created_at"`
}

// useCredit takes one credit for a finished class, if the pair tracks them.
func useCredit(ctx context.Context, tx *sql.Tx, now time.Time, providerID, clientID, bookingID int64) error {
	var pid int64
	var left sql.NullInt64
	err := tx.QueryRowContext(ctx, `SELECT id, credits_left FROM pairings
		WHERE provider_id = ? AND client_id = ? AND status = 'active' FOR UPDATE`, providerID, clientID).Scan(&pid, &left)
	if errors.Is(err, sql.ErrNoRows) || (err == nil && !left.Valid) {
		return nil
	} else if err != nil {
		return err
	}
	bal := left.Int64 - 1
	if _, err := tx.ExecContext(ctx, `UPDATE pairings SET credits_left = ? WHERE id = ?`, bal, pid); err != nil {
		return err
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO credit_entries (pairing_id, kind, delta, balance, booking_id, created_at) VALUES (?, 'class', -1, ?, ?, ?)`, pid, bal, bookingID, now)
	return err
}

// pairingFor loads an active pairing that the signed-in user belongs to.
func (s *Server) pairingFor(ctx context.Context, q querier, id, me int64, lock bool) (provider int64, client int64, left sql.NullInt64, err error) {
	query := `SELECT provider_id, client_id, credits_left FROM pairings WHERE id = ? AND status = 'active' AND (provider_id = ? OR client_id = ?)`
	if lock {
		query += ` FOR UPDATE`
	}
	err = q.QueryRowContext(ctx, query, id, me, me).Scan(&provider, &client, &left)
	return
}

// GET /v1/pairings/{id}/credits — the balance and its history, for either side.
func (s *Server) listCredits(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(r, "id")
	if !ok {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	_, _, left, err := s.pairingFor(r.Context(), s.DB, id, userID(r), false)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusNotFound, "not_found")
		return
	} else if err != nil {
		internal(w, err)
		return
	}
	rows, err := s.DB.QueryContext(r.Context(), `SELECT ce.kind, ce.delta, ce.balance, ce.note, b.start_at, ce.created_at
		FROM credit_entries ce LEFT JOIN bookings b ON b.id = ce.booking_id
		WHERE ce.pairing_id = ? ORDER BY ce.id DESC LIMIT 100`, id)
	if err != nil {
		internal(w, err)
		return
	}
	defer rows.Close()
	out := struct {
		CreditsLeft *int          `json:"credits_left"`
		Entries     []creditEntry `json:"entries"`
	}{Entries: []creditEntry{}}
	if left.Valid {
		n := int(left.Int64)
		out.CreditsLeft = &n
	}
	for rows.Next() {
		var e creditEntry
		if err := rows.Scan(&e.Kind, &e.Delta, &e.Balance, &e.Note, &e.ClassAt, &e.CreatedAt); err != nil {
			internal(w, err)
			return
		}
		out.Entries = append(out.Entries, e)
	}
	writeJSON(w, http.StatusOK, out)
}

// POST /v1/pairings/{id}/credits — coach only.
// {"set": 10} starts or resets tracking; {"delta": -1, "note": "..."} adjusts;
// {"off": true} stops tracking.
func (s *Server) changeCredits(w http.ResponseWriter, r *http.Request) {
	id, ok := parseID(r, "id")
	var in struct {
		Set   *int   `json:"set"`
		Delta *int   `json:"delta"`
		Off   bool   `json:"off"`
		Note  string `json:"note"`
	}
	if !ok || readJSON(r, &in) != nil {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	note := strings.TrimSpace(in.Note)
	n := 0
	for _, b := range []bool{in.Set != nil, in.Delta != nil, in.Off} {
		if b {
			n++
		}
	}
	if n != 1 || len([]rune(note)) > 200 || (in.Set != nil && (*in.Set < 0 || *in.Set > 999)) || (in.Delta != nil && (*in.Delta == 0 || *in.Delta < -999 || *in.Delta > 999)) {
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
	provider, client, left, err := s.pairingFor(ctx, tx, id, me, true)
	if errors.Is(err, sql.ErrNoRows) {
		writeErr(w, http.StatusNotFound, "not_found")
		return
	} else if err != nil {
		internal(w, err)
		return
	}
	if provider != me {
		writeErr(w, http.StatusForbidden, "forbidden")
		return
	}
	var kind string
	var delta int
	var bal *int
	switch {
	case in.Off:
		if !left.Valid {
			writeErr(w, http.StatusConflict, "credits_off")
			return
		}
		kind, delta = "off", 0
	case in.Set != nil:
		kind, bal = "set", in.Set
		delta = *in.Set - int(left.Int64)
	default:
		if !left.Valid {
			writeErr(w, http.StatusConflict, "credits_off")
			return
		}
		b := int(left.Int64) + *in.Delta
		kind, delta, bal = "adjust", *in.Delta, &b
	}
	if _, err := tx.ExecContext(ctx, `UPDATE pairings SET credits_left = ? WHERE id = ?`, bal, id); err != nil {
		internal(w, err)
		return
	}
	if _, err := tx.ExecContext(ctx, `INSERT INTO credit_entries (pairing_id, kind, delta, balance, note, actor_user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
		id, kind, delta, bal, nullIfEmpty(note), me, s.now()); err != nil {
		internal(w, err)
		return
	}
	// the student hears the new number (never the note: it may be private)
	if bal != nil {
		if err := s.enqueue(ctx, tx, client, "credits.updated", map[string]any{"by": provider, "credits": *bal}); err != nil {
			internal(w, err)
			return
		}
	}
	if err := tx.Commit(); err != nil {
		internal(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"credits_left": bal})
}
