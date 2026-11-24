package push

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestRender(t *testing.T) {
	tpe := time.FixedZone("Asia/Taipei", 8*3600)
	at := time.Date(2026, 11, 25, 19, 0, 0, 0, tpe)
	title, body, err := Render("booking.cancel.provider_cancelled_unacked", "zh-TW", Vars{Provider: "陳教練", StartAt: at, Reason: "生病"})
	if err != nil {
		t.Fatal(err)
	}
	if title != "課程已取消" || body != "陳教練 取消了您 11/25（三）19:00 的課，原因請到 App 查看。" {
		t.Fatalf("got %q / %q", title, body)
	}
	_, body, _ = Render("booking.created", "en", Vars{Client: "Amy", StartAt: at})
	if body != "Amy booked a class on Wed 11/25 19:00." {
		t.Fatalf("en body %q", body)
	}
	_, body, _ = Render("booking.created", "ja", Vars{Client: "Amy", StartAt: at})
	if body != "Amy 預約了 11/25（三）19:00 的課。" {
		t.Fatalf("fallback body %q", body)
	}
	if _, _, err := Render("nope", "en", Vars{}); err == nil {
		t.Fatal("want error for unknown key")
	}
	// no template may put the free-text reason on the lock screen
	for k, m := range templates {
		for loc, tx := range m {
			if strings.Contains(tx.body, "{reason}") || strings.Contains(tx.title, "{reason}") {
				t.Errorf("%s/%s shows the reason", k, loc)
			}
		}
	}
	// every template has both languages
	for k, m := range templates {
		for _, loc := range []string{"zh-TW", "en"} {
			if _, ok := m[loc]; !ok {
				t.Errorf("%s missing %s", k, loc)
			}
		}
	}
}

func TestExpoSend(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var in []Message
		_ = json.NewDecoder(r.Body).Decode(&in)
		if len(in) != 2 || in[0].To != "ExponentPushToken[a]" {
			t.Errorf("bad request %+v", in)
		}
		_, _ = w.Write([]byte(`{"data":[{"status":"ok","id":"x"},{"status":"error","message":"gone","details":{"error":"DeviceNotRegistered"}}]}`))
	}))
	defer srv.Close()
	res, err := Expo{URL: srv.URL}.Send(t.Context(), []Message{{To: "ExponentPushToken[a]"}, {To: "ExponentPushToken[b]"}})
	if err != nil {
		t.Fatal(err)
	}
	if !res[0].OK || res[1].OK || !res[1].DeviceGone {
		t.Fatalf("results %+v", res)
	}
}
