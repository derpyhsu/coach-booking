package api

import (
	"bytes"
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	_ "github.com/go-sql-driver/mysql"

	"github.com/derpyhsu/coach-booking/server/internal/auth"
	"github.com/derpyhsu/coach-booking/server/internal/push"
	"github.com/derpyhsu/coach-booking/server/migrations"
)

// Integration test against a real MySQL. Set TEST_DATABASE_DSN to a database
// that may be wiped, e.g. root:root@tcp(127.0.0.1:3306)/coach_test?parseTime=true&loc=UTC&multiStatements=true
func setup(t *testing.T) (*Server, *httptest.Server, *time.Time) {
	dsn := os.Getenv("TEST_DATABASE_DSN")
	if dsn == "" {
		t.Skip("TEST_DATABASE_DSN not set")
	}
	db, err := sql.Open("mysql", dsn)
	if err != nil {
		t.Fatal(err)
	}
	// start from an empty database: drop every table, then run the up migrations
	var tables []string
	rows, err := db.Query(`SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE()`)
	if err != nil {
		t.Fatal(err)
	}
	for rows.Next() {
		var n string
		_ = rows.Scan(&n)
		tables = append(tables, "`"+n+"`")
	}
	rows.Close()
	if len(tables) > 0 {
		if _, err := db.Exec("SET FOREIGN_KEY_CHECKS = 0; DROP TABLE " + strings.Join(tables, ", ") + "; SET FOREIGN_KEY_CHECKS = 1"); err != nil {
			t.Fatal(err)
		}
	}
	ups, _ := fs.Glob(migrations.FS, "*.up.sql") // sorted: 0001, 0002, ...
	for _, f := range ups {
		q, _ := migrations.FS.ReadFile(f)
		if _, err := db.Exec(string(q)); err != nil {
			t.Fatalf("%s: %v", f, err)
		}
	}
	now := time.Date(2026, 11, 23, 2, 0, 0, 0, time.UTC) // Monday 10:00 Taipei
	s := &Server{
		DB:        db,
		Tokens:    auth.Tokens{Secret: []byte("test-secret-test-secret-test-secret"), AccessTTL: 60 * 24 * time.Hour},
		Verifiers: map[string]auth.Verifier{"dev": auth.Dev{}},
	}
	s.Now = func() time.Time { return now }
	ts := httptest.NewServer(s.Router())
	t.Cleanup(func() { ts.Close(); db.Close() })
	return s, ts, &now
}

type client struct {
	t     *testing.T
	base  string
	token string
}

func (c *client) do(method, path string, body any, want int) map[string]any {
	c.t.Helper()
	var out any
	c.doInto(method, path, body, want, &out)
	m, _ := out.(map[string]any)
	return m
}

func (c *client) doInto(method, path string, body any, want int, out any) {
	c.t.Helper()
	var buf bytes.Buffer
	if body != nil {
		_ = json.NewEncoder(&buf).Encode(body)
	}
	req, _ := http.NewRequest(method, c.base+path, &buf)
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		c.t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != want {
		var e map[string]any
		_ = json.NewDecoder(resp.Body).Decode(&e)
		c.t.Fatalf("%s %s = %d %v, want %d", method, path, resp.StatusCode, e, want)
	}
	if out != nil && resp.StatusCode != http.StatusNoContent {
		_ = json.NewDecoder(resp.Body).Decode(out)
	}
}

func signup(t *testing.T, base, sub, name, role string) *client {
	c := &client{t: t, base: base}
	tok := c.do("POST", "/v1/auth/dev", map[string]string{"id_token": "dev:" + sub + ":" + name}, 200)
	c.token = tok["access_token"].(string)
	c.do("POST", "/v1/me/onboarding", map[string]string{"display_name": name, "role": role}, 200)
	return c
}

func TestBookingFlow(t *testing.T) {
	s, ts, now := setup(t)
	coach := signup(t, ts.URL, "c1", "陳教練", "provider")
	amy := signup(t, ts.URL, "s1", "Amy", "client")
	bob := signup(t, ts.URL, "s2", "Bob", "client")

	code := coach.do("GET", "/v1/me/invite", nil, 200)["code"].(string)
	amy.do("POST", "/v1/pairings", map[string]string{"code": code}, 200)
	bob.do("POST", "/v1/pairings", map[string]string{"code": code}, 200)
	coach.do("POST", "/v1/pairings", map[string]string{"code": code}, 400) // can't pair self

	// a student sees the coach's booking rules; the coach's list doesn't carry them
	var mine []pairing
	amy.doInto("GET", "/v1/pairings", nil, 200, &mine)
	if len(mine) != 1 || mine[0].CancelCutoffHours == nil || *mine[0].CancelCutoffHours != 24 || mine[0].RequireApproval == nil {
		t.Fatalf("student pairings = %+v, want the coach's rules", mine)
	}
	var students []pairing
	coach.doInto("GET", "/v1/pairings", nil, 200, &students)
	if len(students) != 2 || students[0].CancelCutoffHours != nil {
		t.Fatalf("coach pairings = %+v, want no rules", students)
	}

	// Wednesday 19:00-21:00 Taipei, 60-minute slots
	coach.do("POST", "/v1/provider/templates", map[string]any{"weekday": 3, "start_time": "19:00", "end_time": "21:00", "slot_minutes": 60}, 201)

	var slots []slotView
	amy.doInto("GET", "/v1/providers/1/slots", nil, 200, &slots)
	// 14-day horizon from Mon 10:00: Wed 25th, Wed 2nd => 4 slots
	if len(slots) != 4 {
		t.Fatalf("slots = %d, want 4", len(slots))
	}
	first := slots[0]
	if want := time.Date(2026, 11, 25, 11, 0, 0, 0, time.UTC); !first.StartAt.Equal(want) {
		t.Fatalf("first slot %v, want %v", first.StartAt, want)
	}

	// two students race for the same slot: exactly one wins
	var wg sync.WaitGroup
	codes := make([]int, 2)
	for i, c := range []*client{amy, bob} {
		wg.Add(1)
		go func(i int, c *client) {
			defer wg.Done()
			buf, _ := json.Marshal(map[string]int64{"slot_id": first.ID})
			req, _ := http.NewRequest("POST", ts.URL+"/v1/bookings", bytes.NewReader(buf))
			req.Header.Set("Authorization", "Bearer "+c.token)
			resp, err := http.DefaultClient.Do(req)
			if err == nil {
				codes[i] = resp.StatusCode
				resp.Body.Close()
			}
		}(i, c)
	}
	wg.Wait()
	if !((codes[0] == 201 && codes[1] == 409) || (codes[0] == 409 && codes[1] == 201)) {
		t.Fatalf("race codes = %v, want one 201 and one 409", codes)
	}
	winner := amy
	if codes[1] == 201 {
		winner = bob
	}

	// the other student sees it as unavailable and not theirs
	var after []slotView
	loser := bob
	if winner == bob {
		loser = amy
	}
	loser.doInto("GET", "/v1/providers/1/slots", nil, 200, &after)
	if after[0].Available || after[0].Mine || after[0].ClientName != nil {
		t.Fatalf("loser view leaks booking: %+v", after[0])
	}

	var list []bookingView
	winner.doInto("GET", "/v1/bookings", nil, 200, &list)
	bid := list[0].ID

	// late cancel (2 hours before) needs a reason and becomes a request
	*now = first.StartAt.Add(-2 * time.Hour)
	winner.do("POST", fmt.Sprintf("/v1/bookings/%d/cancel", bid), nil, 400)
	b := winner.do("POST", fmt.Sprintf("/v1/bookings/%d/cancel", bid), map[string]string{"reason": "加班"}, 200)
	if b["status"] != "cancel_requested" {
		t.Fatalf("status = %v", b["status"])
	}
	// coach rejects, booking stays
	b = coach.do("POST", fmt.Sprintf("/v1/bookings/%d/reject-cancel-request", bid), nil, 200)
	if b["status"] != "booked" {
		t.Fatalf("status = %v", b["status"])
	}
	// coach cancels with reason; slot is free again at once; student must ack
	coach.do("POST", fmt.Sprintf("/v1/bookings/%d/cancel", bid), map[string]string{"reason": "體驗課"}, 200)
	loser.doInto("GET", "/v1/providers/1/slots", nil, 200, &after)
	if !after[0].Available {
		t.Fatal("slot should be open after coach cancel")
	}
	var today map[string]any
	winner.doInto("GET", "/v1/today", nil, 200, &today)
	if n := len(today["action_needed"].([]any)); n != 1 {
		t.Fatalf("student action_needed = %d, want 1", n)
	}
	b = winner.do("POST", fmt.Sprintf("/v1/bookings/%d/ack", bid), nil, 200)
	if b["status"] != "cancelled" {
		t.Fatalf("status = %v", b["status"])
	}

	// loser books the freed slot, class time passes, job completes it
	lb := loser.do("POST", "/v1/bookings", map[string]int64{"slot_id": first.ID}, 201)
	// Today: the new booking is the next class, and sits in "upcoming" unless it's today
	loser.doInto("GET", "/v1/today", nil, 200, &today)
	nextB, _ := today["next"].(map[string]any)
	if nextB == nil || nextB["id"] != lb["id"] {
		t.Fatalf("next = %v, want booking %v", today["next"], lb["id"])
	}
	up, ok := today["upcoming"].([]any)
	if !ok {
		t.Fatalf("upcoming missing: %v", today["upcoming"])
	}
	if len(today["today"].([]any))+len(up) != 1 {
		t.Fatalf("today %d + upcoming %d, want the one booking once", len(today["today"].([]any)), len(up))
	}
	*now = first.StartAt.Add(time.Minute)
	if err := s.RunJobs(t.Context()); err != nil {
		t.Fatal(err)
	}
	var stats []map[string]any
	loser.doInto("GET", "/v1/stats/monthly", nil, 200, &stats)
	if len(stats) != 1 || stats[0]["count"].(float64) != 1 {
		t.Fatalf("stats = %v", stats)
	}

	// ending a pairing cancels future bookings and frees slots
	loser.do("POST", "/v1/bookings", map[string]int64{"slot_id": slots[2].ID}, 201)
	var pairs []pairing
	loser.doInto("GET", "/v1/pairings", nil, 200, &pairs)
	loser.do("DELETE", fmt.Sprintf("/v1/pairings/%d", pairs[0].ID), nil, 204)
	coach.doInto("GET", "/v1/providers/1/slots", nil, 200, &after)
	for _, v := range after {
		if v.ID == slots[2].ID && v.Status != "open" {
			t.Fatalf("slot after unpair = %s, want open", v.Status)
		}
	}
	loser.do("GET", "/v1/providers/1/slots", nil, 403)
}

func TestRequireApprovalExpires(t *testing.T) {
	s, ts, now := setup(t)
	coach := signup(t, ts.URL, "c1", "Coach", "provider")
	amy := signup(t, ts.URL, "s1", "Amy", "client")
	code := coach.do("GET", "/v1/me/invite", nil, 200)["code"].(string)
	amy.do("POST", "/v1/pairings", map[string]string{"code": code}, 200)
	coach.do("PATCH", "/v1/provider/settings", map[string]any{"require_approval": true}, 200)
	coach.do("POST", "/v1/provider/templates", map[string]any{"weekday": 5, "start_time": "08:00", "end_time": "09:00"}, 201)
	var slots []slotView
	amy.doInto("GET", "/v1/providers/1/slots", nil, 200, &slots)
	b := amy.do("POST", "/v1/bookings", map[string]int64{"slot_id": slots[0].ID}, 201)
	if b["status"] != "pending_approval" {
		t.Fatalf("status = %v", b["status"])
	}
	*now = now.Add(25 * time.Hour) // nobody answered
	if err := s.RunJobs(t.Context()); err != nil {
		t.Fatal(err)
	}
	b = amy.do("GET", fmt.Sprintf("/v1/bookings/%d", int64(b["id"].(float64))), nil, 200)
	if b["status"] != "cancelled" {
		t.Fatalf("status after timeout = %v", b["status"])
	}
}

type fakePush struct {
	sent []push.Message
	fail error
	gone map[string]bool
}

func (f *fakePush) Send(_ context.Context, msgs []push.Message) ([]push.Result, error) {
	if f.fail != nil {
		return nil, f.fail
	}
	out := make([]push.Result, len(msgs))
	for i, m := range msgs {
		if f.gone[m.To] {
			out[i] = push.Result{DeviceGone: true}
			continue
		}
		f.sent = append(f.sent, m)
		out[i] = push.Result{OK: true}
	}
	return out, nil
}

func TestPushDelivery(t *testing.T) {
	s, ts, _ := setup(t)
	fp := &fakePush{gone: map[string]bool{"ExponentPushToken[old]": true}}
	s.Push = fp
	coach := signup(t, ts.URL, "c1", "陳教練", "provider")
	amy := signup(t, ts.URL, "s1", "Amy", "client")
	amy.do("PATCH", "/v1/me", map[string]string{"locale": "en"}, 200)
	coach.do("PUT", "/v1/me/devices", map[string]string{"expo_token": "ExponentPushToken[coach]", "platform": "android"}, 204)
	coach.do("PUT", "/v1/me/devices", map[string]string{"expo_token": "ExponentPushToken[old]", "platform": "ios"}, 204)
	amy.do("PUT", "/v1/me/devices", map[string]string{"expo_token": "ExponentPushToken[amy]", "platform": "android"}, 204)
	amy.do("PUT", "/v1/me/devices", map[string]string{"expo_token": "nope", "platform": "android"}, 400)

	code := coach.do("GET", "/v1/me/invite", nil, 200)["code"].(string)
	amy.do("POST", "/v1/pairings", map[string]string{"code": code}, 200)
	coach.do("POST", "/v1/provider/templates", map[string]any{"weekday": 3, "start_time": "19:00", "end_time": "20:00"}, 201)
	var slots []slotView
	amy.doInto("GET", "/v1/providers/1/slots", nil, 200, &slots)

	// Expo down: nothing sent, retried later
	fp.fail = fmt.Errorf("network down")
	b := amy.do("POST", "/v1/bookings", map[string]int64{"slot_id": slots[0].ID}, 201)
	if err := s.DeliverOutbox(t.Context()); err != nil {
		t.Fatal(err)
	}
	if len(fp.sent) != 0 {
		t.Fatalf("sent while failing: %v", fp.sent)
	}
	var attempts int
	_ = s.DB.QueryRow(`SELECT attempts FROM outbox WHERE id = 1`).Scan(&attempts)
	if attempts != 1 {
		t.Fatalf("attempts = %d, want 1", attempts)
	}
	_, _ = s.DB.Exec(`UPDATE outbox SET run_after = '2000-01-01'`) // skip the backoff wait

	fp.fail = nil
	coach.do("POST", fmt.Sprintf("/v1/bookings/%d/cancel", int64(b["id"].(float64))), map[string]string{"reason": "生病"}, 200)
	if err := s.DeliverOutbox(t.Context()); err != nil {
		t.Fatal(err)
	}
	if len(fp.sent) != 2 {
		t.Fatalf("sent = %+v, want 2", fp.sent)
	}
	if m := fp.sent[0]; m.To != "ExponentPushToken[coach]" || m.Title != "新的預約" || m.Body != "Amy 預約了 11/25（三）19:00 的課。" {
		t.Fatalf("coach push = %+v", m)
	}
	if m := fp.sent[1]; m.To != "ExponentPushToken[amy]" || m.Body != "陳教練 cancelled your class on Wed 11/25 19:00. Open the app to see why." {
		t.Fatalf("client push = %+v", m)
	}
	var n int
	_ = s.DB.QueryRow(`SELECT COUNT(*) FROM device_tokens WHERE expo_token = 'ExponentPushToken[old]'`).Scan(&n)
	if n != 0 {
		t.Fatal("dead token not removed")
	}
	_ = s.DB.QueryRow(`SELECT COUNT(*) FROM outbox WHERE sent_at IS NULL`).Scan(&n)
	if n != 0 {
		t.Fatalf("%d outbox rows still pending", n)
	}
	// nothing new: nothing sent again
	if err := s.DeliverOutbox(t.Context()); err != nil || len(fp.sent) != 2 {
		t.Fatalf("redelivery: %v %d", err, len(fp.sent))
	}
}

func TestRateLimits(t *testing.T) {
	_, ts, now := setup(t)
	amy := signup(t, ts.URL, "s1", "Amy", "client")
	// guessing invite codes: 10 lookups a minute, then 429
	for range 10 {
		amy.do("GET", "/v1/invites/zzzzzzzzzzzz", nil, 404)
	}
	amy.do("GET", "/v1/invites/zzzzzzzzzzzz", nil, 429)
	*now = now.Add(time.Minute)
	amy.do("GET", "/v1/invites/zzzzzzzzzzzz", nil, 404)

	// sign-in: 20 a minute per IP (the bucket has refilled during the minute above)
	anon := &client{t: t, base: ts.URL}
	for range 20 {
		anon.do("POST", "/v1/auth/dev", map[string]string{"id_token": "dev:x:X"}, 200)
	}
	anon.do("POST", "/v1/auth/dev", map[string]string{"id_token": "dev:x:X"}, 429)
}

func TestDeleteAccount(t *testing.T) {
	s, ts, _ := setup(t)
	fp := &fakePush{}
	s.Push = fp
	coach := signup(t, ts.URL, "c1", "陳教練", "provider")
	amy := signup(t, ts.URL, "s1", "Amy", "client")
	coach.do("PUT", "/v1/me/devices", map[string]string{"expo_token": "ExponentPushToken[coach]", "platform": "android"}, 204)
	amy.do("PUT", "/v1/me/devices", map[string]string{"expo_token": "ExponentPushToken[amy]", "platform": "android"}, 204)
	code := coach.do("GET", "/v1/me/invite", nil, 200)["code"].(string)
	amy.do("POST", "/v1/pairings", map[string]string{"code": code}, 200)
	coach.do("POST", "/v1/provider/templates", map[string]any{"weekday": 3, "start_time": "19:00", "end_time": "21:00"}, 201)
	var slots []slotView
	amy.doInto("GET", "/v1/providers/1/slots", nil, 200, &slots)
	b := amy.do("POST", "/v1/bookings", map[string]int64{"slot_id": slots[0].ID}, 201)
	bid := int64(b["id"].(float64))
	if err := s.DeliverOutbox(t.Context()); err != nil {
		t.Fatal(err)
	}
	fp.sent = nil

	// a refresh token from sign-in, to check it dies too
	c2 := &client{t: t, base: ts.URL}
	refresh := c2.do("POST", "/v1/auth/dev", map[string]string{"id_token": "dev:c1:陳教練"}, 200)["refresh_token"].(string)

	coach.do("DELETE", "/v1/me", nil, 400) // needs the confirmation
	coach.do("DELETE", "/v1/me", map[string]string{"confirm": "delete"}, 204)

	// signed out everywhere, at once
	coach.do("GET", "/v1/me", nil, 401)
	c2.do("POST", "/v1/auth/refresh", map[string]string{"refresh_token": refresh}, 401)

	// Amy: no connection, the class is cancelled, one push saying why
	var pairs []pairing
	amy.doInto("GET", "/v1/pairings", nil, 200, &pairs)
	if len(pairs) != 0 {
		t.Fatalf("pairings = %+v, want none", pairs)
	}
	got := amy.do("GET", fmt.Sprintf("/v1/bookings/%d", bid), nil, 200)
	if got["status"] != "cancelled" || got["provider_name"] != "" {
		t.Fatalf("booking after delete = %v", got)
	}
	if err := s.DeliverOutbox(t.Context()); err != nil {
		t.Fatal(err)
	}
	if len(fp.sent) != 1 || fp.sent[0].To != "ExponentPushToken[amy]" || fp.sent[0].Body != "陳教練 已刪除帳號，之後的 1 堂課已一併取消。" {
		t.Fatalf("pushes = %+v", fp.sent)
	}

	// what is left of the account holds nothing personal
	var name string
	var email sql.NullString
	var n int
	_ = s.DB.QueryRow(`SELECT display_name, email FROM users WHERE id = 1`).Scan(&name, &email)
	if name != "" || email.Valid {
		t.Fatalf("user row kept %q %v", name, email)
	}
	for q, want := range map[string]int{
		`SELECT COUNT(*) FROM auth_identities WHERE user_id = 1`:                           0,
		`SELECT COUNT(*) FROM device_tokens WHERE user_id = 1`:                             0,
		`SELECT COUNT(*) FROM refresh_tokens WHERE user_id = 1 AND revoked_at IS NULL`:     0,
		`SELECT COUNT(*) FROM invite_codes WHERE owner_user_id = 1 AND revoked_at IS NULL`: 0,
		`SELECT COUNT(*) FROM slot_templates WHERE provider_id = 1 AND active`:             0,
		`SELECT COUNT(*) FROM slots WHERE provider_id = 1 AND status = 'open'`:             0,
	} {
		if err := s.DB.QueryRow(q).Scan(&n); err != nil || n != want {
			t.Fatalf("%s = %d (%v), want %d", q, n, err, want)
		}
	}

	// the same Google account can start again, as a new person
	again := signup(t, ts.URL, "c1", "陳教練", "provider")
	if me := again.do("GET", "/v1/me", nil, 200); me["id"].(float64) == 1 {
		t.Fatal("signed back into the deleted account")
	}
}

func TestDeleteAccountPage(t *testing.T) {
	s, ts, _ := setup(t)
	noRedirect := &http.Client{CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	get := func(path string) string {
		resp, err := http.Get(ts.URL + path)
		if err != nil {
			t.Fatal(err)
		}
		defer resp.Body.Close()
		var buf bytes.Buffer
		_, _ = buf.ReadFrom(resp.Body)
		if resp.StatusCode != 200 {
			t.Fatalf("GET %s = %d", path, resp.StatusCode)
		}
		return buf.String()
	}
	if page := get("/delete-account"); !strings.Contains(page, "刪除帳號") || !strings.Contains(page, `name="account"`) {
		t.Fatalf("page = %.300s", page)
	}
	if page := get("/privacy"); !strings.Contains(page, "隱私權政策") || !strings.Contains(page, "Effective date: 2026") {
		t.Fatalf("privacy = %.300s", page)
	}
	post := func(form url.Values, want int) {
		resp, err := noRedirect.PostForm(ts.URL+"/delete-account", form)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		if resp.StatusCode != want {
			t.Fatalf("POST %v = %d, want %d", form, resp.StatusCode, want)
		}
	}
	post(url.Values{"account": {""}}, 400)
	post(url.Values{"account": {"amy@gmail.com"}, "contact": {"amy@gmail.com"}}, 303)
	post(url.Values{"account": {"bot"}, "website": {"spam.example"}}, 303) // honeypot: dropped
	if !strings.Contains(get("/delete-account?sent=1"), "已收到") {
		t.Fatal("no thank-you note")
	}

	// it lands in the inbox, where the team sees it
	s.AdminToken = "admin-secret"
	admin := &client{t: t, base: ts.URL, token: "admin-secret"}
	var list []feedbackThread
	admin.doInto("GET", "/v1/admin/feedback", nil, 200, &list)
	if len(list) != 1 || list[0].Kind != "deletion_request" || *list[0].Account != "amy@gmail.com" || *list[0].Contact != "amy@gmail.com" {
		t.Fatalf("inbox = %+v", list)
	}
	(&client{t: t, base: ts.URL, token: "wrong"}).do("GET", "/v1/admin/feedback", nil, 401)
}

func TestFeedbackInbox(t *testing.T) {
	s, ts, _ := setup(t)
	fp := &fakePush{}
	s.Push = fp
	amy := signup(t, ts.URL, "s1", "Amy", "client")
	bob := signup(t, ts.URL, "s2", "Bob", "client")
	amy.do("PUT", "/v1/me/devices", map[string]string{"expo_token": "ExponentPushToken[amy]", "platform": "android"}, 204)

	// no admin token configured: the admin API is not there at all
	(&client{t: t, base: ts.URL, token: ""}).do("GET", "/v1/admin/feedback", nil, 404)
	s.AdminToken = "admin-secret"
	admin := &client{t: t, base: ts.URL, token: "admin-secret"}

	amy.do("POST", "/v1/me/feedback", map[string]string{"message": "  "}, 400)
	id := int64(amy.do("POST", "/v1/me/feedback", map[string]string{"message": "可以加月曆同步嗎？", "platform": "android"}, 201)["id"].(float64))
	bob.do("POST", fmt.Sprintf("/v1/me/feedback/%d/messages", id), map[string]string{"message": "hi"}, 404) // not his

	admin.do("POST", fmt.Sprintf("/v1/admin/feedback/%d/reply", id), map[string]string{"message": "謝謝，已經排進計畫了！"}, 204)
	var mine []feedbackThread
	amy.doInto("GET", "/v1/me/feedback", nil, 200, &mine)
	if len(mine) != 1 || !mine[0].Unread || len(mine[0].Messages) != 2 || !mine[0].Messages[1].FromTeam {
		t.Fatalf("amy's inbox = %+v", mine)
	}
	if err := s.DeliverOutbox(t.Context()); err != nil {
		t.Fatal(err)
	}
	if len(fp.sent) != 1 || fp.sent[0].Title != "意見回饋有新回覆" || strings.Contains(fp.sent[0].Body, "計畫") {
		t.Fatalf("push = %+v", fp.sent)
	}
	amy.do("POST", fmt.Sprintf("/v1/me/feedback/%d/read", id), nil, 204)
	admin.do("POST", fmt.Sprintf("/v1/admin/feedback/%d/close", id), nil, 204)
	amy.do("POST", fmt.Sprintf("/v1/me/feedback/%d/messages", id), map[string]string{"message": "太好了"}, 204)
	amy.doInto("GET", "/v1/me/feedback", nil, 200, &mine)
	if mine[0].Unread || mine[0].Status != "open" || len(mine[0].Messages) != 3 {
		t.Fatalf("after reply back = %+v", mine[0])
	}
	var bobs []feedbackThread
	bob.doInto("GET", "/v1/me/feedback", nil, 200, &bobs)
	if len(bobs) != 0 {
		t.Fatal("bob sees amy's feedback")
	}

	// deleting the account takes the inbox with it
	amy.do("DELETE", "/v1/me", map[string]string{"confirm": "delete"}, 204)
	var n int
	_ = s.DB.QueryRow(`SELECT COUNT(*) FROM feedback_threads`).Scan(&n)
	if n != 0 {
		t.Fatalf("%d threads left after delete", n)
	}
}

// A student with two coaches (pilates and tennis) can't book two classes at
// the same time: the clashing slot is marked, and booking it is refused.
func TestTimeConflictAcrossCoaches(t *testing.T) {
	_, ts, _ := setup(t)
	pilates := signup(t, ts.URL, "c1", "皮拉提斯", "provider")
	tennis := signup(t, ts.URL, "c2", "網球", "provider")
	amy := signup(t, ts.URL, "s1", "Amy", "client")
	for _, c := range []*client{pilates, tennis} {
		code := c.do("GET", "/v1/me/invite", nil, 200)["code"].(string)
		amy.do("POST", "/v1/pairings", map[string]string{"code": code}, 200)
	}
	// pilates Wed 19:00-20:00; tennis Wed 19:30-20:30 overlaps it
	pilates.do("POST", "/v1/provider/templates", map[string]any{"weekday": 3, "start_time": "19:00", "end_time": "20:00", "slot_minutes": 60}, 201)
	tennis.do("POST", "/v1/provider/templates", map[string]any{"weekday": 3, "start_time": "19:30", "end_time": "21:30", "slot_minutes": 60}, 201)

	var p, tn []slotView
	amy.doInto("GET", "/v1/providers/1/slots", nil, 200, &p)
	amy.do("POST", "/v1/bookings", map[string]int64{"slot_id": p[0].ID}, 201)

	amy.doInto("GET", "/v1/providers/2/slots", nil, 200, &tn)
	if tn[0].ConflictWith == nil || *tn[0].ConflictWith != "皮拉提斯" {
		t.Fatalf("19:30 slot conflict = %v, want 皮拉提斯", tn[0].ConflictWith)
	}
	if tn[1].ConflictWith != nil {
		t.Fatalf("20:30 slot marked as conflict")
	}
	got := amy.do("POST", "/v1/bookings", map[string]int64{"slot_id": tn[0].ID}, 409)
	if got["error"] != "time_conflict" || got["with"] != "皮拉提斯" {
		t.Fatalf("clash = %v", got)
	}
	amy.do("POST", "/v1/bookings", map[string]int64{"slot_id": tn[1].ID}, 201) // 20:30 is fine
}

// Optional class credits: set, used by a finished class, adjusted by the
// coach with a note; a late cancellation doesn't use one. Plus the one-hour
// reminder to both sides, sent once.
func TestCreditsAndReminder(t *testing.T) {
	s, ts, now := setup(t)
	coach := signup(t, ts.URL, "c1", "陳教練", "provider")
	amy := signup(t, ts.URL, "s1", "Amy", "client")
	code := coach.do("GET", "/v1/me/invite", nil, 200)["code"].(string)
	amy.do("POST", "/v1/pairings", map[string]string{"code": code}, 200)
	var pairs []pairing
	coach.doInto("GET", "/v1/pairings", nil, 200, &pairs)
	pid := pairs[0].ID
	if pairs[0].CreditsLeft != nil {
		t.Fatalf("credits tracked before the coach set them")
	}
	path := fmt.Sprintf("/v1/pairings/%d/credits", pid)
	amy.do("POST", path, map[string]any{"set": 5}, 403)                        // students can't change them
	coach.do("POST", path, map[string]any{"delta": 1}, 409)                    // not tracking yet
	coach.do("POST", path, map[string]any{"set": 3, "delta": 1}, 400)          // one change at a time
	coach.do("POST", path, map[string]any{"set": 3, "note": "買 3 堂"}, 200)
	coach.do("POST", path, map[string]any{"delta": 1, "note": "補登現金"}, 200) // 4

	coach.do("POST", "/v1/provider/templates", map[string]any{"weekday": 3, "start_time": "19:00", "end_time": "21:00", "slot_minutes": 60}, 201)
	var slots []slotView
	amy.doInto("GET", "/v1/providers/1/slots", nil, 200, &slots)
	b1 := amy.do("POST", "/v1/bookings", map[string]int64{"slot_id": slots[0].ID}, 201)
	b2 := amy.do("POST", "/v1/bookings", map[string]int64{"slot_id": slots[1].ID}, 201)

	// 70 minutes before: no reminder yet; 50 minutes before: one each, once
	*now = slots[0].StartAt.Add(-70 * time.Minute)
	if err := s.RunJobs(t.Context()); err != nil {
		t.Fatal(err)
	}
	count := func(key string) (n int) {
		_ = s.DB.QueryRow(`SELECT COUNT(*) FROM outbox WHERE template_key = ?`, key).Scan(&n)
		return
	}
	if count("booking.reminder.client") != 0 {
		t.Fatal("reminder sent too early")
	}
	*now = slots[0].StartAt.Add(-50 * time.Minute)
	for range 2 {
		if err := s.RunJobs(t.Context()); err != nil {
			t.Fatal(err)
		}
	}
	if count("booking.reminder.client") != 1 || count("booking.reminder.provider") != 1 {
		t.Fatalf("reminders = %d / %d, want 1 / 1", count("booking.reminder.client"), count("booking.reminder.provider"))
	}

	// a late cancellation the coach approves doesn't use a credit
	amy.do("POST", fmt.Sprintf("/v1/bookings/%d/cancel", int64(b2["id"].(float64))), map[string]string{"reason": "加班"}, 200)
	coach.do("POST", fmt.Sprintf("/v1/bookings/%d/approve-cancel-request", int64(b2["id"].(float64))), nil, 200)

	// the first class starts: it completes and uses one credit
	*now = slots[1].StartAt.Add(time.Minute)
	if err := s.RunJobs(t.Context()); err != nil {
		t.Fatal(err)
	}
	var got struct {
		CreditsLeft *int          `json:"credits_left"`
		Entries     []creditEntry `json:"entries"`
	}
	amy.doInto("GET", path, nil, 200, &got)
	if got.CreditsLeft == nil || *got.CreditsLeft != 3 || len(got.Entries) != 3 || got.Entries[0].Kind != "class" || got.Entries[0].ClassAt == nil {
		t.Fatalf("credits = %+v", got)
	}
	_ = b1
	coach.do("POST", path, map[string]any{"off": true}, 200)
	amy.doInto("GET", "/v1/pairings", nil, 200, &pairs)
	if pairs[0].CreditsLeft != nil {
		t.Fatalf("credits still tracked after off")
	}
}
