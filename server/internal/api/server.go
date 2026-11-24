// Package api holds the HTTP handlers.
package api

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"github.com/derpyhsu/coach-booking/server/internal/auth"
	"github.com/derpyhsu/coach-booking/server/internal/push"
)

type Server struct {
	DB        *sql.DB
	Tokens    auth.Tokens
	Verifiers map[string]auth.Verifier // "google", "line", "dev"
	Now       func() time.Time
	Push      push.Sender // nil: notifications stay queued
	// CORSOrigins lets a browser on these origins call the API
	// (the Expo web preview during development). Phones don't need it.
	CORSOrigins []string
}

func (s *Server) now() time.Time {
	if s.Now != nil {
		return s.Now().UTC()
	}
	return time.Now().UTC()
}

func (s *Server) Router() http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RequestID, middleware.RealIP, middleware.Logger, middleware.Recoverer, s.cors)
	r.Route("/v1", func(r chi.Router) {
		r.Get("/health", s.health)
		r.Post("/auth/{provider}", s.login)
		r.Post("/auth/refresh", s.refresh)
		r.Post("/auth/logout", s.logout)

		r.Group(func(r chi.Router) {
			r.Use(s.requireUser)
			r.Get("/me", s.getMe)
			r.Patch("/me", s.patchMe)
			r.Post("/me/onboarding", s.onboarding)
			r.Put("/me/devices", s.putDevice)
			r.Delete("/me/devices", s.deleteDevice)
			r.Get("/me/invite", s.getInvite)
			r.Post("/me/invite/reset", s.resetInvite)
			r.Get("/invites/{code}", s.lookupInvite)
			r.Post("/pairings", s.createPairing)
			r.Get("/pairings", s.listPairings)
			r.Delete("/pairings/{id}", s.endPairing)

			r.Get("/provider/settings", s.getSettings)
			r.Patch("/provider/settings", s.patchSettings)
			r.Get("/provider/templates", s.listTemplates)
			r.Post("/provider/templates", s.createTemplate)
			r.Delete("/provider/templates/{id}", s.deleteTemplate)
			r.Post("/provider/slots", s.createSlot)
			r.Patch("/provider/slots/{id}", s.patchSlot)
			r.Get("/providers/{id}/slots", s.providerSlots)

			r.Post("/bookings", s.createBooking)
			r.Get("/bookings", s.listBookings)
			r.Get("/bookings/{id}", s.getBooking)
			r.Post("/bookings/{id}/{action}", s.bookingAction)
			r.Get("/today", s.today)
			r.Get("/stats/monthly", s.monthlyStats)
		})
	})
	return r
}

func (s *Server) health(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	if err := s.DB.PingContext(ctx); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"status": "db unavailable"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" && slices.Contains(s.CORSOrigins, origin) {
			h := w.Header()
			h.Set("Access-Control-Allow-Origin", origin)
			h.Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE")
			h.Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
			h.Add("Vary", "Origin")
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

// ---- auth context ----

type ctxKey struct{}

func (s *Server) requireUser(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := r.Header.Get("Authorization")
		tok, ok := strings.CutPrefix(h, "Bearer ")
		if !ok {
			writeErr(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		id, err := s.Tokens.ParseAccess(tok, s.now())
		if err != nil {
			writeErr(w, http.StatusUnauthorized, "unauthorized")
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, id)))
	})
}

func userID(r *http.Request) int64 { return r.Context().Value(ctxKey{}).(int64) }

// ---- helpers ----

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

// writeErr sends {"error": code}; the app maps codes to translated messages.
func writeErr(w http.ResponseWriter, status int, code string) {
	writeJSON(w, status, map[string]string{"error": code})
}

func readJSON(r *http.Request, v any) error {
	dec := json.NewDecoder(http.MaxBytesReader(nil, r.Body, 1<<20))
	dec.DisallowUnknownFields()
	return dec.Decode(v)
}

func internal(w http.ResponseWriter, err error) {
	if errors.Is(err, context.Canceled) {
		return
	}
	log.Printf("internal error: %v", err)
	writeErr(w, http.StatusInternalServerError, "internal")
}
