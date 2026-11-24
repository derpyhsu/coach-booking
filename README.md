# coach-booking

教練約課 App（Android 先，iOS 後）。

- `server/` Go 後端（API + 背景工作）
- `app/` Expo（React Native）App
- `infra/` 本機資料庫設定
- `design/` 品牌提案、App 圖示原始檔

文件：

- `AGENTS.md`：開發指令和規則。Cursor、Claude Code、Codex 都會讀這份（`CLAUDE.md` 和 `.cursor/rules/` 指向它）
- `MOBILE-DESIGN.md`：設計規範
- `docs/PHONE-TESTING.md`：在 Android 手機上測試

需求與計畫文件在 Claude Docs。

## 本機跑後端

```bash
docker compose -f infra/docker-compose.yml up -d   # 啟動 MySQL
cd server && JWT_SECRET=<至少32字元> DEV_AUTH=1 go run ./cmd/api   # 啟動 API（自動建立資料表）
curl localhost:8080/v1/health                      # {"status":"ok"}
```

測試：`cd server && go test ./...`

### 環境變數

| 名稱 | 說明 |
|---|---|
| `DATABASE_DSN` | MySQL 連線字串（預設連本機 docker） |
| `JWT_SECRET` | 簽發登入 token 的密鑰，至少 32 字元（必填） |
| `GOOGLE_CLIENT_IDS` | Google 登入的 OAuth client ID，逗號分隔 |
| `LINE_CHANNEL_ID` | LINE Login channel ID |
| `DEV_AUTH=1` | 開發用假登入：`POST /v1/auth/dev {"id_token":"dev:<id>:<名字>"}`，正式環境不可開 |
| `APP_ENV` | 正式環境設為 `production`。設了之後若誤開 `DEV_AUTH`，伺服器會拒絕啟動 |
| `EXPO_ACCESS_TOKEN` | 選填。只有在 Expo 開啟「加強推播安全」時才需要 |
| `CORS_ORIGINS` | 開發用。允許哪些網址的瀏覽器呼叫 API，例如 `http://localhost:8081`（App 的網頁預覽） |
| `TRUST_PROXY=1` | 伺服器前面有反向代理（負載平衡器）並會改寫 `X-Forwarded-For` 時才設定。用來取得使用者真實 IP，給登入次數限制使用 |
| `SUPPORT_EMAIL` | 選填。顯示在公開的刪除帳號頁（`/delete-account`），給打不開 App 的人寫信申請刪除。Google Play 上架時要填這一頁的網址 |
