# AGENTS.md

Instructions for AI coding agents (Codex, Cursor, Claude Code, and others)
and for people. `CLAUDE.md` and `.cursor/rules/` point here; keep this file
the single source of truth.

## What this is

課到 Kado (store name; the repo and code still say coach-booking): a 1-on-1 class booking app for a coach and their
students. Android first, iOS later. Traditional Chinese and English.

- `server/` Go 1.26 API (chi, MySQL 8.4) + background jobs (expiry,
  completion, slot generation, push outbox).
- `app/` Expo SDK 58 (React Native, expo-router, TypeScript strict,
  Reanimated 4).
- `infra/` local MySQL (docker compose).
- `design/` brand directions, icon sources.
- `MOBILE-DESIGN.md` the design system. **Read it before touching any UI.**
- `docs/PHONE-TESTING.md` how to run the app on a real Android phone.
- `docs/HANDOFF.md` current status, product decisions and the next tasks
  in order. Read it first when picking up the project.

## Commands

```bash
# database (MySQL on :3306, root/root, app/app, db "coach")
docker compose -f infra/docker-compose.yml up -d

# API on :8080 (creates tables on start)
cd server && JWT_SECRET=dev-secret-dev-secret-dev-secret-0123 DEV_AUTH=1 \
  CORS_ORIGINS=http://localhost:8081 go run ./cmd/api

# server checks (integration tests need a wipeable MySQL database)
cd server && go vet ./... && \
  TEST_DATABASE_DSN='root:root@tcp(127.0.0.1:3306)/coach_test?parseTime=true&loc=UTC&multiStatements=true' go test ./...

# app
cd app && npm install
cd app && npm run typecheck          # tsc, must pass
cd app && npx expo start             # phone (Expo Go) or press w for web
```

Create the test database once:
`docker exec infra-mysql-1 mysql -uroot -proot -e "CREATE DATABASE IF NOT EXISTS coach_test"`.

Dev sign-in (only with `DEV_AUTH=1`): the login screen's dev form, or
`POST /v1/auth/dev {"id_token":"dev:<id>:<name>"}`.

CI (`.github/workflows/`) runs the server tests and the app type check on
every push. Keep both green.

## Rules

### Everywhere
- Small, focused commits with a why in the message. Push to `main` only
  when checks pass.
- Never commit secrets (`.env`, keys, keystores). `app/.env.example` shows
  the variables.
- Server time comes from `s.now()` (tests use a fake clock). Don't call
  `time.Now()` or MySQL `NOW()` in handlers.
- All times are stored in UTC and shown in Taipei time (`app/src/lib/time.ts`,
  server `providerSettings.location()`).

### Server
- Every endpoint checks that the signed-in user may touch the row
  (provider vs client vs paired). Never trust ids from the client alone.
- Booking state changes go through `internal/booking` (the state machine);
  handlers don't set `status` directly.
- Side effects (push) go through the outbox in the same transaction.
- Push texts (`internal/push/templates.go`) need zh-TW and en, and must not
  include free-text reasons (they show on the lock screen).
- Add or extend an integration test in `internal/api/flow_test.go` for any
  new behaviour.

### App
- Follow `MOBILE-DESIGN.md`. Use tokens and components from
  `src/components/kit.tsx` and `motion.tsx`; no raw colours, font sizes or
  ad-hoc animations in screens.
- Every visible string goes through `useI18n().t()` with both `zh` and `en`
  entries in `src/lib/i18n.tsx`. No literal text in screens.
- No em/en dashes in visible text; time ranges use `span()` ("19:00 到
  20:00").
- Every data screen handles loading (skeleton), empty, error and offline.
- Tappable things use `PressableScale`, are at least 48 high, and have an
  accessibility label when they have no visible text.
- Tokens live in SecureStore (`src/lib/storage.ts`); release builds require
  an https API URL.

### Verifying UI changes
Run the web preview (`npx expo start --web`) against the local API and look
at the screens you changed, in light and dark, Chinese and English, at
390x844. Native-only features (push, camera, haptics) need a phone; see
`docs/PHONE-TESTING.md`.
