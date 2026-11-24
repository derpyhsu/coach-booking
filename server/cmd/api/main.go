// Command api runs the HTTP API (and, later, background jobs).
package main

import (
	"context"
	"database/sql"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	_ "github.com/go-sql-driver/mysql"
	"github.com/golang-migrate/migrate/v4"
	migratemysql "github.com/golang-migrate/migrate/v4/database/mysql"
	"github.com/golang-migrate/migrate/v4/source/iofs"

	apipkg "github.com/derpyhsu/coach-booking/server/internal/api"
	"github.com/derpyhsu/coach-booking/server/internal/auth"
	"github.com/derpyhsu/coach-booking/server/internal/push"
	"github.com/derpyhsu/coach-booking/server/migrations"
)

func main() {
	dsn := env("DATABASE_DSN", "app:app@tcp(127.0.0.1:3306)/coach?parseTime=true&loc=UTC&multiStatements=true")
	addr := env("ADDR", ":8080")

	db, err := sql.Open("mysql", dsn)
	if err != nil {
		log.Fatalf("open db: %v", err)
	}
	if err := waitForDB(db, 30*time.Second); err != nil {
		log.Fatalf("db not reachable: %v", err)
	}
	if err := runMigrations(db); err != nil {
		log.Fatalf("migrate: %v", err)
	}

	secret, err := auth.MustSecret(env("JWT_SECRET", ""))
	if err != nil {
		log.Fatal(err)
	}
	verifiers := map[string]auth.Verifier{}
	if ids := env("GOOGLE_CLIENT_IDS", ""); ids != "" {
		verifiers["google"] = auth.Google{ClientIDs: strings.Split(ids, ",")}
	}
	if ch := env("LINE_CHANNEL_ID", ""); ch != "" {
		verifiers["line"] = auth.LINE{ChannelID: ch}
	}
	if env("DEV_AUTH", "") == "1" {
		if env("APP_ENV", "") == "production" {
			log.Fatal("DEV_AUTH=1 is not allowed when APP_ENV=production")
		}
		log.Print("WARNING: dev sign-in enabled (DEV_AUTH=1) — never in production")
		verifiers["dev"] = auth.Dev{}
	}
	api := &apipkg.Server{DB: db, Tokens: auth.Tokens{Secret: secret, AccessTTL: 15 * time.Minute}, Verifiers: verifiers,
		Push: push.Expo{AccessToken: os.Getenv("EXPO_ACCESS_TOKEN")}}
	api.TrustProxy = env("TRUST_PROXY", "") == "1"
	api.SupportEmail = os.Getenv("SUPPORT_EMAIL")
	if v := os.Getenv("CORS_ORIGINS"); v != "" {
		api.CORSOrigins = strings.Split(v, ",")
	}
	srv := &http.Server{Addr: addr, Handler: api.Router(), ReadHeaderTimeout: 10 * time.Second}
	go func() {
		log.Printf("listening on %s", addr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatal(err)
		}
	}()

	go runJobs(api)
	go deliverPush(api)

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx)
}

// runJobs: every minute expire/complete bookings; every hour top up slots.
func runJobs(api *apipkg.Server) {
	tick := time.NewTicker(time.Minute)
	defer tick.Stop()
	n := 0
	for {
		ctx, cancel := context.WithTimeout(context.Background(), 50*time.Second)
		if err := api.RunJobs(ctx); err != nil {
			log.Printf("jobs: %v", err)
		}
		if n%60 == 0 {
			if err := api.GenerateAllSlots(ctx); err != nil {
				log.Printf("generate slots: %v", err)
			}
		}
		cancel()
		n++
		<-tick.C
	}
}

func runMigrations(db *sql.DB) error {
	src, err := iofs.New(migrations.FS, ".")
	if err != nil {
		return err
	}
	driver, err := migratemysql.WithInstance(db, &migratemysql.Config{})
	if err != nil {
		return err
	}
	m, err := migrate.NewWithInstance("iofs", src, "mysql", driver)
	if err != nil {
		return err
	}
	if err := m.Up(); err != nil && !errors.Is(err, migrate.ErrNoChange) {
		return err
	}
	return nil
}

func waitForDB(db *sql.DB, max time.Duration) error {
	deadline := time.Now().Add(max)
	for {
		err := db.Ping()
		if err == nil || time.Now().After(deadline) {
			return err
		}
		time.Sleep(time.Second)
	}
}

func env(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

// deliverPush sends queued notifications every few seconds.
func deliverPush(api *apipkg.Server) {
	tick := time.NewTicker(5 * time.Second)
	defer tick.Stop()
	for range tick.C {
		ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
		if err := api.DeliverOutbox(ctx); err != nil {
			log.Printf("push: %v", err)
		}
		cancel()
	}
}
