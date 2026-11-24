package api

import (
	"embed"
	htmltemplate "html/template"
	"net/http"
	"strings"
	"unicode/utf8"
)

//go:embed pages/*.html
var pagesFS embed.FS

var (
	deleteAccountHTML = htmltemplate.Must(htmltemplate.ParseFS(pagesFS, "pages/delete-account.html", "pages/style.html"))
	privacyHTML       = htmltemplate.Must(htmltemplate.ParseFS(pagesFS, "pages/privacy.html", "pages/style.html"))
)

// privacyEffective is the privacy policy's effective date. Change it with
// every meaningful edit to pages/privacy.html.
const privacyEffective = "2026-11-24"

// GET /privacy: the privacy policy (Google Play and the app link here).
func (s *Server) privacyPage(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=3600")
	_ = privacyHTML.Execute(w, struct{ Effective string }{privacyEffective})
}

type deletePageData struct {
	Sent    bool
	Invalid bool
	Account string
	Contact string
	Message string
}

// GET /delete-account: the public page Google Play asks for. It says how to
// delete an account in the app, what happens to the data, and has a form for
// people who can no longer open the app. It lands in the feedback inbox.
func (s *Server) deleteAccountPage(w http.ResponseWriter, r *http.Request) {
	s.renderDeletePage(w, http.StatusOK, deletePageData{Sent: r.URL.Query().Get("sent") == "1"})
}

// POST /delete-account (form): stores a deletion request for us to handle.
func (s *Server) deleteAccountRequest(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 16<<10)
	if err := r.ParseForm(); err != nil {
		s.renderDeletePage(w, http.StatusBadRequest, deletePageData{Invalid: true})
		return
	}
	// a field people never see: bots fill it in
	if r.PostForm.Get("website") != "" {
		http.Redirect(w, r, "/delete-account?sent=1#form", http.StatusSeeOther)
		return
	}
	d := deletePageData{
		Account: strings.TrimSpace(r.PostForm.Get("account")),
		Contact: strings.TrimSpace(r.PostForm.Get("contact")),
		Message: strings.TrimSpace(r.PostForm.Get("message")),
	}
	if d.Account == "" || utf8.RuneCountInString(d.Account) > 200 || utf8.RuneCountInString(d.Contact) > 200 || utf8.RuneCountInString(d.Message) > maxFeedback {
		d.Invalid = true
		s.renderDeletePage(w, http.StatusBadRequest, d)
		return
	}
	body := d.Message
	if body == "" {
		body = "(delete my account)"
	}
	var contact any
	if d.Contact != "" {
		contact = d.Contact
	}
	if _, err := s.newThread(r.Context(), "deletion_request", nil, d.Account, contact, "web", body); err != nil {
		internal(w, err)
		return
	}
	// redirect so a refresh does not send it twice
	http.Redirect(w, r, "/delete-account?sent=1#form", http.StatusSeeOther)
}

func (s *Server) renderDeletePage(w http.ResponseWriter, code int, d deletePageData) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	_ = deleteAccountHTML.Execute(w, d)
}
