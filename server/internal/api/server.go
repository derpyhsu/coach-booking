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
	"github.com/derpyhsu/coach-booking/server/internal/ratelimit"
	"math"
	"net"
	"strconv"
	"sync"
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
	// TrustProxy: take the client IP from X-Forwarded-For / X-Real-IP. Only
	// set it when a proxy in front of the API overwrites those headers;
	// otherwise anyone could fake their IP and dodge the sign-in limit.
	TrustProxy bool
	// AdminToken guards /v1/admin (answering feedback). Empty: no admin API.
	AdminToken string

	limitsOnce sync.Once
	limits     limits
}

// limits: per IP for sign-in (nobody is signed in yet), per user after.
type limits struct {
	auth, invite, user *ratelimit.Limiter
}

func (s *Server) rl() *limits {
	s.limitsOnce.Do(func() {
		s.limits = limits{
			auth:   ratelimit.New(20, time.Minute), // sign-in and token refresh, per IP
			invite: ratelimit.New(10, time.Minute), // invite-code lookups, per user: slows code guessing
			user:   ratelimit.New(120, time.Minute),
		}
	})
	return &s.limits
}

// limit refuses with 429 once key(r) has used up its bucket.
func (s *Server) limit(l func(*limits) *ratelimit.Limiter, key func(*http.Request) string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ok, wait := l(s.rl()).Allow(key(r), s.now())
			if !ok {
				w.Header().Set("Retry-After", strconv.Itoa(int(math.Ceil(wait.Seconds()))))
				writeErr(w, http.StatusTooManyRequests, "rate_limited")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func clientIP(r *http.Request) string {
	if host, _, err := net.SplitHostPort(r.RemoteAddr); err == nil {
		return host
	}
	return r.RemoteAddr
}

func userKey(r *http.Request) string { return strconv.FormatInt(userID(r), 10) }

func (s *Server) now() time.Time {
	if s.Now != nil {
		return s.Now().UTC()
	}
	return time.Now().UTC()
}

func (s *Server) Router() http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	if s.TrustProxy {
		r.Use(middleware.RealIP)
	}
	r.Use(middleware.Logger, middleware.Recoverer, s.cors)
	authLimit := s.limit(func(l *limits) *ratelimit.Limiter { return l.auth }, clientIP)
	r.Get("/privacy", s.privacyPage)
	r.Get("/delete-account", s.deleteAccountPage)
	r.With(authLimit).Post("/delete-account", s.deleteAccountRequest)
	r.Route("/v1", func(r chi.Router) {
		r.Get("/health", s.health)
		r.With(authLimit).Post("/auth/{provider}", s.login)
		r.With(authLimit).Post("/auth/refresh", s.refresh)
		r.Post("/auth/logout", s.logout)

		r.Route("/admin", func(r chi.Router) {
			r.Use(authLimit, s.requireAdmin)
			r.Get("/feedback", s.adminListFeedback)
			r.Post("/feedback/{id}/reply", s.adminReply)
			r.Post("/feedback/{id}/close", s.adminClose)
		})

		r.Group(func(r chi.Router) {
			r.Use(s.requireUser, s.limit(func(l *limits) *ratelimit.Limiter { return l.user }, userKey))
			r.Get("/me", s.getMe)
			r.Patch("/me", s.patchMe)
			r.Delete("/me", s.deleteMe)
			r.Get("/me/feedback", s.listMyFeedback)
			r.Post("/me/feedback", s.postFeedback)
			r.Post("/me/feedback/{id}/messages", s.postFeedbackMessage)
			r.Post("/me/feedback/{id}/read", s.readFeedback)
			r.Post("/me/onboarding", s.onboarding)
			r.Put("/me/devices", s.putDevice)
			r.Delete("/me/devices", s.deleteDevice)
			r.Get("/me/invite", s.getInvite)
			r.Post("/me/invite/reset", s.resetInvite)
			r.With(s.limit(func(l *limits) *ratelimit.Limiter { return l.invite }, userKey)).Get("/invites/{code}", s.lookupInvite)
			r.Post("/pairings", s.createPairing)
			r.Get("/pairings", s.listPairings)
			r.Delete("/pairings/{id}", s.endPairing)
			r.Get("/pairings/{id}/credits", s.listCredits)
			r.Post("/pairings/{id}/credits", s.changeCredits)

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
		// a deleted account's access token stops working at once, not when it expires
		var live bool
		if err := s.DB.QueryRowContext(r.Context(), `SELECT deleted_at IS NULL FROM users WHERE id = ?`, id).Scan(&live); err != nil || !live {
			if err != nil && !errors.Is(err, sql.ErrNoRows) {
				internal(w, err)
				return
			}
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
