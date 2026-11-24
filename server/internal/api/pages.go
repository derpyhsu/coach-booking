package api

import (
	"embed"
	htmltemplate "html/template"
	"net/http"
)

//go:embed pages/*.html
var pagesFS embed.FS

var deleteAccountHTML = htmltemplate.Must(htmltemplate.ParseFS(pagesFS, "pages/delete-account.html"))

// GET /delete-account: the public page Google Play asks for, saying how to
// delete an account and what happens to the data. Linked from the store listing.
func (s *Server) deleteAccountPage(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "public, max-age=3600")
	_ = deleteAccountHTML.Execute(w, struct{ Email string }{s.SupportEmail})
}
