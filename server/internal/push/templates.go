// Package push renders notification text and sends it through Expo.
package push

import (
	"fmt"
	"strings"
	"time"
)

// Vars are the values a template may use.
type Vars struct {
	Provider string    // provider's display name
	Client   string    // client's display name
	Other    string    // the other side (pairing.ended)
	StartAt  time.Time // class start, already in the provider's time zone
	Reason   string
	Count    int // cancelled bookings (pairing.ended)
}

type text struct{ title, body string }

// Placeholders: {provider} {client} {other} {time} {reason} {count}.
// Tone: polite (您) but not stiff.
// Privacy: notifications show on the lock screen, so they never carry the
// free-text cancellation reason; the app shows it after unlocking.
var templates = map[string]map[string]text{
	"booking.reminder.client": {
		"zh-TW": {"1 小時後上課", "{time} 和 {provider} 的課快開始了。"},
		"en":    {"Class in an hour", "Your class with {provider} starts at {time}."},
	},
	"booking.reminder.provider": {
		"zh-TW": {"1 小時後上課", "{time} 和 {client} 的課快開始了。"},
		"en":    {"Class in an hour", "Your class with {client} starts at {time}."},
	},
	"credits.updated": {
		"zh-TW": {"堂數已更新", "{other} 更新了您的堂數，目前剩 {count} 堂。"},
		"en":    {"Classes updated", "{other} updated your classes. You have {count} left."},
	},
	"booking.created": {
		"zh-TW": {"新的預約", "{client} 預約了 {time} 的課。"},
		"en":    {"New booking", "{client} booked a class on {time}."},
	},
	"booking.needs_approval": {
		"zh-TW": {"預約待確認", "{client} 想預約 {time} 的課，請確認是否接受。"},
		"en":    {"Booking request", "{client} would like to book {time}. Please accept or decline."},
	},
	"booking.approve.booked": {
		"zh-TW": {"預約已確認", "{provider} 已確認您 {time} 的預約。"},
		"en":    {"Booking confirmed", "{provider} confirmed your class on {time}."},
	},
	"booking.reject.cancelled": {
		"zh-TW": {"預約未成立", "很抱歉，{provider} 無法接受您 {time} 的預約。"},
		"en":    {"Booking declined", "Sorry, {provider} couldn't accept your booking for {time}."},
	},
	"booking.expire.cancelled": {
		"zh-TW": {"預約已失效", "{provider} 未及時確認，您 {time} 的預約已自動取消。"},
		"en":    {"Booking request expired", "{provider} didn't respond in time, so your request for {time} was cancelled."},
	},
	"booking.cancel.cancelled": {
		"zh-TW": {"預約已取消", "{client} 取消了 {time} 的課。"},
		"en":    {"Booking cancelled", "{client} cancelled the class on {time}."},
	},
	"booking.cancel.cancel_requested": {
		"zh-TW": {"取消申請", "{client} 申請取消 {time} 的課，請到 App 查看並決定是否同意。"},
		"en":    {"Cancellation request", "{client} asked to cancel the class on {time}. Open the app to approve or decline."},
	},
	"booking.cancel.provider_cancelled_unacked": {
		"zh-TW": {"課程已取消", "{provider} 取消了您 {time} 的課，原因請到 App 查看。"},
		"en":    {"Class cancelled", "{provider} cancelled your class on {time}. Open the app to see why."},
	},
	"booking.approve_cancel_request.cancelled": {
		"zh-TW": {"取消申請已同意", "{provider} 已同意取消您 {time} 的課。"},
		"en":    {"Cancellation approved", "{provider} approved cancelling your class on {time}."},
	},
	"booking.reject_cancel_request.booked": {
		"zh-TW": {"取消申請未同意", "{provider} 未同意取消，您 {time} 的課照常進行。"},
		"en":    {"Cancellation declined", "{provider} declined the cancellation. Your class on {time} is still on."},
	},
	"pairing.ended": {
		"zh-TW": {"配對已解除", "{other} 已與您解除配對。"},
		"en":    {"Connection ended", "{other} ended the connection with you."},
	},
	"account.deleted": {
		"zh-TW": {"配對已解除", "{other} 已刪除帳號，與您的配對已解除。"},
		"en":    {"Connection ended", "{other} deleted their account, so your connection has ended."},
	},
	"account.deleted.with_bookings": {
		"zh-TW": {"配對已解除", "{other} 已刪除帳號，之後的 {count} 堂課已一併取消。"},
		"en":    {"Connection ended", "{other} deleted their account. {count} upcoming classes were cancelled."},
	},
	"feedback.replied": {
		"zh-TW": {"意見回饋有新回覆", "我們回覆了您的意見回饋，請到 App 查看。"},
		"en":    {"New reply to your feedback", "We replied to your feedback. Open the app to read it."},
	},
	"pairing.ended.with_bookings": {
		"zh-TW": {"配對已解除", "{other} 已與您解除配對，之後的 {count} 堂課已一併取消。"},
		"en":    {"Connection ended", "{other} ended the connection with you. {count} upcoming classes were cancelled."},
	},
}

// HasTemplate reports whether key is known.
func HasTemplate(key string) bool { _, ok := templates[key]; return ok }

// Render returns the title and body for key in locale (falls back to zh-TW).
func Render(key, locale string, v Vars) (title, body string, err error) {
	byLocale, ok := templates[key]
	if !ok {
		return "", "", fmt.Errorf("push: unknown template %q", key)
	}
	t, ok := byLocale[locale]
	if !ok {
		locale = "zh-TW"
		t = byLocale[locale]
	}
	reason := v.Reason
	if reason == "" {
		reason = map[string]string{"zh-TW": "未填寫", "en": "not given"}[locale]
	}
	r := strings.NewReplacer(
		"{provider}", v.Provider,
		"{client}", v.Client,
		"{other}", v.Other,
		"{time}", FormatTime(v.StartAt, locale),
		"{reason}", reason,
		"{count}", fmt.Sprint(v.Count),
	)
	return r.Replace(t.title), r.Replace(t.body), nil
}

var zhWeekday = [...]string{"日", "一", "二", "三", "四", "五", "六"}

// FormatTime gives e.g. "11/25（三）19:00" or "Wed 11/25 19:00".
func FormatTime(t time.Time, locale string) string {
	if t.IsZero() {
		return ""
	}
	if locale == "en" {
		return t.Format("Mon 1/2 15:04")
	}
	return fmt.Sprintf("%d/%d（%s）%s", t.Month(), t.Day(), zhWeekday[t.Weekday()], t.Format("15:04"))
}
