package api

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/derpyhsu/coach-booking/server/internal/push"
)

const maxPushAttempts = 8

// PUT /v1/me/devices  {"expo_token", "platform"} — called by the app after
// it gets notification permission, and whenever the token changes.
func (s *Server) putDevice(w http.ResponseWriter, r *http.Request) {
	var in struct {
		ExpoToken string `json:"expo_token"`
		Platform  string `json:"platform"`
	}
	if err := readJSON(r, &in); err != nil || !validExpoToken(in.ExpoToken) || (in.Platform != "ios" && in.Platform != "android") {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	// a phone that changes hands moves to the new user
	if _, err := s.DB.ExecContext(r.Context(),
		`INSERT INTO device_tokens (user_id, expo_token, platform) VALUES (?, ?, ?)
		 ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), platform = VALUES(platform)`,
		userID(r), in.ExpoToken, in.Platform); err != nil {
		internal(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// DELETE /v1/me/devices  {"expo_token"} — called on logout.
func (s *Server) deleteDevice(w http.ResponseWriter, r *http.Request) {
	var in struct {
		ExpoToken string `json:"expo_token"`
	}
	if err := readJSON(r, &in); err != nil || in.ExpoToken == "" {
		writeErr(w, http.StatusBadRequest, "bad_request")
		return
	}
	if _, err := s.DB.ExecContext(r.Context(), `DELETE FROM device_tokens WHERE user_id = ? AND expo_token = ?`, userID(r), in.ExpoToken); err != nil {
		internal(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func validExpoToken(t string) bool {
	return len(t) <= 255 && strings.HasSuffix(t, "]") &&
		(strings.HasPrefix(t, "ExponentPushToken[") || strings.HasPrefix(t, "ExpoPushToken["))
}

type outboxRow struct {
	id, recipient int64
	key           string
	payload       map[string]any
	attempts      int
}

type pending struct {
	row      outboxRow
	tokens   []string
	firstMsg int // index into the batch
}

// DeliverOutbox sends due push notifications. Runs every few seconds from
// a single worker; with several API instances only one should run it.
func (s *Server) DeliverOutbox(ctx context.Context) error {
	if s.Push == nil {
		return nil
	}
	now := s.now()
	rows, err := s.DB.QueryContext(ctx, `SELECT id, recipient_user_id, template_key, payload, attempts FROM outbox
		WHERE kind = 'push' AND sent_at IS NULL AND run_after <= ? AND attempts < ? ORDER BY id LIMIT 100`, now, maxPushAttempts)
	if err != nil {
		return err
	}
	var due []outboxRow
	for rows.Next() {
		var o outboxRow
		var raw []byte
		if err := rows.Scan(&o.id, &o.recipient, &o.key, &raw, &o.attempts); err != nil {
			rows.Close()
			return err
		}
		_ = json.Unmarshal(raw, &o.payload)
		due = append(due, o)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return err
	}

	var batch []push.Message
	var items []pending
	for _, o := range due {
		msg, tokens, err := s.buildPush(ctx, o)
		var perm permanentErr
		if err != nil && !errors.As(err, &perm) {
			return err
		}
		if err != nil {
			// bad data will not fix itself: give up on this row
			if err := s.finishOutbox(ctx, o.id, maxPushAttempts, err.Error()); err != nil {
				return err
			}
			continue
		}
		if len(tokens) == 0 {
			if err := s.finishOutbox(ctx, o.id, -1, "no_devices"); err != nil {
				return err
			}
			continue
		}
		items = append(items, pending{row: o, tokens: tokens, firstMsg: len(batch)})
		for _, t := range tokens {
			m := msg
			m.To = t
			batch = append(batch, m)
		}
	}
	if len(batch) == 0 {
		return nil
	}

	results, sendErr := s.Push.Send(ctx, batch)
	for _, it := range items {
		if sendErr != nil {
			if err := s.retryOutbox(ctx, it.row, sendErr.Error()); err != nil {
				return err
			}
			continue
		}
		delivered, gone := false, 0
		var lastErr string
		for i, tok := range it.tokens {
			r := results[it.firstMsg+i]
			switch {
			case r.OK:
				delivered = true
			case r.DeviceGone:
				gone++
				if _, err := s.DB.ExecContext(ctx, `DELETE FROM device_tokens WHERE expo_token = ?`, tok); err != nil {
					return err
				}
			default:
				lastErr = r.Error
			}
		}
		var err error
		switch {
		case delivered:
			err = s.finishOutbox(ctx, it.row.id, -1, "")
		case gone == len(it.tokens):
			err = s.finishOutbox(ctx, it.row.id, -1, "devices_gone")
		default:
			err = s.retryOutbox(ctx, it.row, lastErr)
		}
		if err != nil {
			return err
		}
	}
	return nil
}

// finishOutbox marks a row done. attempts < 0 keeps the current count;
// maxPushAttempts marks it as permanently failed (sent_at stays NULL).
func (s *Server) finishOutbox(ctx context.Context, id int64, attempts int, note string) error {
	if attempts == maxPushAttempts {
		_, err := s.DB.ExecContext(ctx, `UPDATE outbox SET attempts = ?, last_error = ? WHERE id = ?`, attempts, note, id)
		return err
	}
	_, err := s.DB.ExecContext(ctx, `UPDATE outbox SET sent_at = ?, last_error = ? WHERE id = ?`, s.now(), nullIfEmpty(note), id)
	return err
}

// retryOutbox backs off 1, 2, 4 … minutes.
func (s *Server) retryOutbox(ctx context.Context, o outboxRow, note string) error {
	next := s.now().Add(time.Minute << o.attempts)
	_, err := s.DB.ExecContext(ctx, `UPDATE outbox SET attempts = attempts + 1, run_after = ?, last_error = ? WHERE id = ?`, next, note, o.id)
	return err
}

// permanentErr marks data problems that retrying will not fix.
type permanentErr struct{ error }

func payloadInt(p map[string]any, k string) int64 {
	f, _ := p[k].(float64)
	return int64(f)
}

// buildPush renders the message (without To) in the recipient's language.
func (s *Server) buildPush(ctx context.Context, o outboxRow) (push.Message, []string, error) {
	var locale string
	if err := s.DB.QueryRowContext(ctx, `SELECT locale FROM users WHERE id = ? AND deleted_at IS NULL`, o.recipient).Scan(&locale); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return push.Message{}, nil, nil // account gone: nothing to send
		}
		return push.Message{}, nil, err
	}
	var v push.Vars
	key := o.key
	data := map[string]any{"type": o.key}
	if bid := payloadInt(o.payload, "booking_id"); bid > 0 {
		var start time.Time
		var tz string
		err := s.DB.QueryRowContext(ctx, `SELECT b.start_at, pu.display_name, cu.display_name, COALESCE(ps.timezone, 'Asia/Taipei')
			FROM bookings b JOIN users pu ON pu.id = b.provider_id JOIN users cu ON cu.id = b.client_id
			LEFT JOIN provider_settings ps ON ps.user_id = b.provider_id WHERE b.id = ?`, bid).Scan(&start, &v.Provider, &v.Client, &tz)
		if err != nil {
			if errors.Is(err, sql.ErrNoRows) {
				err = permanentErr{err}
			}
			return push.Message{}, nil, fmt.Errorf("booking %d: %w", bid, err)
		}
		loc, err := time.LoadLocation(tz)
		if err != nil {
			loc = time.FixedZone("UTC+8", 8*3600)
		}
		v.StartAt = start.In(loc)
		v.Reason, _ = o.payload["reason"].(string)
		data["booking_id"] = bid
	}
	if name, ok := o.payload["name"].(string); ok {
		// account.deleted: the name was copied in before the account was blanked
		v.Other = name
		v.Count = int(payloadInt(o.payload, "cancelled_bookings"))
		if key == "account.deleted" && v.Count > 0 {
			key = "account.deleted.with_bookings"
		}
	} else if by := payloadInt(o.payload, "by"); by > 0 {
		if err := s.DB.QueryRowContext(ctx, `SELECT display_name FROM users WHERE id = ?`, by).Scan(&v.Other); err != nil {
			if errors.Is(err, sql.ErrNoRows) {
				err = permanentErr{err}
			}
			return push.Message{}, nil, fmt.Errorf("user %d: %w", by, err)
		}
		v.Count = int(payloadInt(o.payload, "cancelled_bookings"))
		if _, ok := o.payload["credits"]; ok {
			v.Count = int(payloadInt(o.payload, "credits"))
		}
		if key == "pairing.ended" && v.Count > 0 {
			key = "pairing.ended.with_bookings"
		}
	}
	if fid := payloadInt(o.payload, "feedback_id"); fid > 0 {
		data["feedback_id"] = fid
	}
	title, body, err := push.Render(key, locale, v)
	if err != nil {
		return push.Message{}, nil, permanentErr{err}
	}
	rows, err := s.DB.QueryContext(ctx, `SELECT expo_token FROM device_tokens WHERE user_id = ? ORDER BY id`, o.recipient)
	if err != nil {
		return push.Message{}, nil, err
	}
	defer rows.Close()
	var tokens []string
	for rows.Next() {
		var t string
		if err := rows.Scan(&t); err != nil {
			return push.Message{}, nil, err
		}
		tokens = append(tokens, t)
	}
	return push.Message{Title: title, Body: body, Data: data, Sound: "default"}, tokens, rows.Err()
}
