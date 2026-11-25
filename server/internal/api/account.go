package api

import "net/http"

// DELETE /v1/me  {"confirm": "delete"}: deletes the signed-in account.
//
// What goes: sign-in links (so the same Google or LINE account can start
// fresh), sessions, phones, invite codes, the name and email, the feedback inbox,
// and free text this user wrote (cancel reasons). Every connection ends, upcoming classes
// with those people are cancelled and the other side gets a push. A coach's
// weekly hours stop and their unbooked future slots close.
//
// What stays: past classes, with the name blanked, because they are also the
// other person's history. The app shows a blank name as "deleted user".
func (s *Server) deleteMe(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Confirm string `json:"confirm"`
	}
	if err := readJSON(r, &in); err != nil || in.Confirm != "delete" {
		writeErr(w, http.StatusBadRequest, "confirm_required")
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

	var name string
	if err := tx.QueryRowContext(ctx, `SELECT display_name FROM users WHERE id = ? AND deleted_at IS NULL FOR UPDATE`, me).Scan(&name); err != nil {
		internal(w, err) // requireUser already checked the account exists
		return
	}

	// end every connection, the same way "unpair" does
	type pair struct{ id, provider, client int64 }
	rows, err := tx.QueryContext(ctx, `SELECT id, provider_id, client_id FROM pairings
		WHERE status = 'active' AND (provider_id = ? OR client_id = ?) FOR UPDATE`, me, me)
	if err != nil {
		internal(w, err)
		return
	}
	var pairs []pair
	for rows.Next() {
		var p pair
		if err := rows.Scan(&p.id, &p.provider, &p.client); err != nil {
			rows.Close()
			internal(w, err)
			return
		}
		pairs = append(pairs, p)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		internal(w, err)
		return
	}
	for _, p := range pairs {
		n, err := s.closePairing(ctx, tx, p.id, p.provider, p.client, me, "account_deleted")
		if err != nil {
			internal(w, err)
			return
		}
		other := p.provider
		if me == p.provider {
			other = p.client
		}
		// the name goes in the payload: by the time the push is sent, it is gone from users
		if err := s.enqueue(ctx, tx, other, "account.deleted", map[string]any{"name": name, "cancelled_bookings": n}); err != nil {
			internal(w, err)
			return
		}
	}

	steps := []struct {
		q    string
		args []any
	}{
		// coach side: no new slots, close the unbooked future ones
		{`UPDATE slot_templates SET active = FALSE WHERE provider_id = ?`, []any{me}},
		{`UPDATE slots SET status = 'closed' WHERE provider_id = ? AND status = 'open' AND start_at > ?`, []any{me, s.now()}},
		// credentials and devices
		{`DELETE FROM auth_identities WHERE user_id = ?`, []any{me}},
		{`UPDATE refresh_tokens SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL`, []any{s.now(), me}},
		{`DELETE FROM device_tokens WHERE user_id = ?`, []any{me}},
		{`UPDATE invite_codes SET revoked_at = ? WHERE owner_user_id = ? AND revoked_at IS NULL`, []any{s.now(), me}},
		// pushes still waiting for this account
		{`DELETE FROM outbox WHERE recipient_user_id = ? AND sent_at IS NULL`, []any{me}},
		// their feedback inbox
		{`DELETE m FROM feedback_messages m JOIN feedback_threads t ON t.id = m.thread_id WHERE t.user_id = ?`, []any{me}},
		{`DELETE FROM feedback_threads WHERE user_id = ?`, []any{me}},
		// free text this user wrote
		{`UPDATE bookings SET cancel_reason = NULL WHERE cancelled_by = ?`, []any{me}},
		{`UPDATE booking_events SET reason = NULL WHERE actor_user_id = ?`, []any{me}},
		// notes about this person's class credits, on either side
		{`UPDATE credit_entries ce JOIN pairings p ON p.id = ce.pairing_id SET ce.note = NULL WHERE p.provider_id = ? OR p.client_id = ?`, []any{me, me}},
		// the person
		{`UPDATE users SET display_name = '', email = NULL, deleted_at = ? WHERE id = ?`, []any{s.now(), me}},
	}
	for _, st := range steps {
		if _, err := tx.ExecContext(ctx, st.q, st.args...); err != nil {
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
