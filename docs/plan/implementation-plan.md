# 教練約課 App：實作計畫

Nov 23, 2026 · @Derpy

## 目標與範圍

需求來源：[教練約課 App：使用者地圖與需求規劃](requirements.md)。本文件只講「怎麼蓋出來、什麼順序」。樣式先不設計，用簡單統一的元件，之後再調。

### MVP（第一次上架 Android）包含

- Google / LINE 登入、稱呼、選角色（我要開課 / 我要上課），一個帳號一個角色
- 配對：我的 QR、掃描器、邀請連結、App Links、未安裝導向 Play、安裝後自動配對、解除配對
- 時段：每週模板、單次關閉 / 加開、地點
- 預約與取消：完整狀態圖（含需確認模式、期限內申請、教練取消待學生確認）
- 今日頁、週課表（固定格線）、歷史課程、每月上課統計
- 推播（需求文件中的 P0 項目）
- 「加入日曆」按鈕（開手機日曆，不需 Google 驗證）
- 繁體中文與英文
- 刪除帳號、隱私權政策、錯誤監控

### MVP 不包含（第二版 P1）

Google 日曆自動同步、堂數、訂閱（RevenueCat＋20 位與 14 天門檻）、iOS、帳號綁定（Google＋LINE 同一帳號）、推播每日彙整。廣告推廣期不做。

**為什麼訂閱放第二版：** 剛上架沒人會超過 20 位學生，先讓教練用起來。但後端一開始就保留 `entitlements` 與限制檢查的位置（先設為不限），之後開啟不用改架構。

### 完成定義

Android 版在 Play 商店正式上架，且至少一位真實教練帶自己的學生，連續兩週用 App 約課，沒有回頭用 LINE 對時間。

## 先採用的預設值

不訪談直接做，所以需求文件裡的待決事項先用以下值。全部做成可設定或後端常數，之後看實際使用再調，不用改程式。

| 項目 | 預設值 | 可否由教練改 |
| --- | --- | --- |
| 預約是否需教練確認 | 直接成立 | 可（改成需確認） |
| 需確認模式下的逾時 | 送出後 24 小時，或開課前 2 小時，先到者為準，自動視為未接受 | 否 |
| 取消期限 | 開課前 24 小時 | 可 |
| 開放範圍 | 14 天 | 可（免費版上限 14 天，訂閱上線前先不限制上限也可） |
| 每堂長度 | 60 分鐘 | 可（模板層級） |
| 取消申請到開課仍未處理 | 維持預約 | 否 |
| 課前提醒 | 開課前 2 小時 | 可（各自） |
| 教練取消未確認的再提醒 | 原開課前 3 小時 | 否 |
| 稱謂 | 「教練」/「Coach」 | 可 |
| 免費版學生上限 | 20 位（訂閱上線前不啟用） | — |

先選「直接成立」是因為它少一步等待，最能體現「不用在 LINE 來回問」的價值。教練想把時段留給特定學生時，可以改成需確認或用教練取消流程。

## 專案結構與技術選型

### Repo 結構（一個 GitHub repo）

```
coach-booking/
  app/        Expo App（TypeScript）
  server/     Go 後端（API + 背景工作）
    cmd/api/        程式入口
    internal/booking/  狀態機與規則（純函式，最重要）
    internal/store/    資料庫存取（sqlc 產生）
    internal/jobs/     時段產生、提醒、outbox 發送
    migrations/        資料表變更
  web/        邀請落地頁、assetlinks.json、隱私權政策（靜態檔，由 Go 服務直接提供）
  infra/      docker-compose、部署腳本
```

### App

| 用途 | 選用 |
| --- | --- |
| 框架 | Expo（development build，不用 Expo Go），EAS Build 出包、EAS Update 做 OTA |
| 畫面與深層連結 | Expo Router |
| API 資料 | TanStack Query |
| 多語系 | expo-localization + i18next + react-i18next |
| 推播 | expo-notifications |
| 掃 QR | expo-camera（內建條碼掃描） |
| 產生 QR | react-native-qrcode-svg |
| Google 登入 | @react-native-google-signin/google-signin |
| LINE 登入 | @xmartlabs/react-native-line |
| Install Referrer | Play Install Referrer 原生模組（實作時選一個有維護的套件） |
| 加入日曆 | expo-calendar 或開啟系統日曆的新增事件畫面 |
| 錯誤監控 | Sentry（@sentry/react-native） |
| 儲存登入 token | expo-secure-store |

### 後端

| 用途 | 選用 |
| --- | --- |
| HTTP 路由 | chi |
| 資料庫 | MySQL 8，sqlc 產生存取程式，golang-migrate 管理變更 |
| 驗證 Google 登入 | google.golang.org/api/idtoken 驗證 ID token |
| 驗證 LINE 登入 | 呼叫 LINE 的 ID token verify API |
| 自己的登入狀態 | 短效 JWT access token + 存在資料庫的 refresh token |
| 推播 | 呼叫 Expo Push API |
| 背景工作 | 同一個程式內的 goroutine，每分鐘掃 outbox 與到期事項；用 MySQL `SELECT … FOR UPDATE SKIP LOCKED` 取工作，之後開多台也不會重複執行 |
| 錯誤監控 | Sentry Go SDK |

### 環境

- **本機開發：** docker-compose 跑 MySQL；Go 直接跑；App 裝在實體 Android 手機（development build）。
- **正式環境：** GCP asia-east1 一台小 VM，docker-compose（Go + MySQL + Caddy 自動 HTTPS），每日備份到 Cloud Storage。
- **測試環境：** 前期不另開，封閉測試直接用正式環境。

## 里程碑與工作項目

&#91;embedded content: 里程碑 · 7 個階段，約 14 週\]

週數是假設：以每週約 20 小時、第一次寫 React Native 估算。全職投入大約可以減半。每個里程碑結束都要有「能在手機上操作的東西」，不累積看不到的工。

### M0 帳號與環境（第 1 週）

- 申請：Google Play 開發者帳號（US$25，個人帳號需身分驗證，可能要幾天）、GCP 專案、網域、LINE Developers 的 LINE Login channel、Expo 帳號、Sentry。
- 建 repo、本機 docker-compose MySQL、Go 程式骨架與健康檢查 API。
- `npx create-expo-app` 建 App，做出 development build 裝到自己手機，能打到本機 API。
- **驗收：** 手機上的 App 顯示後端回傳的「ok」。

### M1 後端核心（第 2–4 週）

- 資料表與 migration（見「資料表設計」）。
- 登入：驗證 Google / LINE ID token，建立或找到使用者，發 JWT。
- 配對：邀請碼產生 / 重設、用邀請碼配對、解除配對。
- 時段：模板 CRUD、例外（關閉 / 加開）、每日產生時段的工作（冪等）。
- **預約狀態機**：純函式＋完整單元測試，再接上資料庫交易。這是整個專案最值得花時間的地方。
- outbox：每次狀態改變寫入待發送通知（此階段只寫 log，不真的發）。
- **驗收：** 用 curl 或 API 工具走完「教練開時段 → 學生預約 → 各種取消」全流程。

### M2 App 主流程（第 5–7 週）

- 多語系架構先建好，之後所有文字都走翻譯檔。
- 登入、稱呼、選角色。
- 配對（先用輸入邀請碼，QR 留到 M3）。
- 教練：模板設定、例外、今日頁、週課表、待處理清單、學生名單、設定（取消期限、確認模式、開放範圍、稱謂）。
- 學生：今日頁、教練頁（固定格線週課表）、預約、取消 / 申請取消、確認教練取消。
- **驗收：** 兩支手機（一個教練、一個學生）完整走過預約與三種取消。

### M3 推播與 QR（第 8–9 週）

- 推播權限（在第一次建時段 / 第一次預約後詢問）、上傳 push token、outbox 接 Expo Push、後端依收件人語系產生文字、點推播跳到對應畫面。
- 課前提醒、教練取消未確認再提醒等排程推播。
- 我的 QR、掃描器。
- 網域上放 `assetlinks.json` 與邀請落地頁；App Links 開啟配對確認頁。
- 未安裝：落地頁導向 Play 並帶 referrer；第一次開啟讀 referrer 自動配對。
- **驗收：** 沒裝 App 的手機用相機掃 QR，裝完後直接出現配對確認。

### M4 補齊功能（第 10 週）

- 加入日曆按鈕、每月上課統計、歷史課程。
- 刪除帳號、意見回饋入口、最低版本檢查。
- 英文翻譯補齊。

### M5 封閉測試（第 11–13 週）

- 部署正式環境、每日備份、健康監控。
- 隱私權政策、Play 資料安全性表單、商店頁（繁中 / 英文）。
- Play 封閉測試：個人開發者帳號需 12 位測試者連續 14 天（上架前確認最新規則）。找 1–2 位教練帶學生來測，正好湊人數。
- 每週用 OTA 修 bug。
- 同時開始申請 Google 日曆權限的 OAuth 驗證，讓 P1 不卡在等審核。

### M6 正式上架（第 14 週）

- 送審、上架、追蹤第一週的 Sentry 與使用數據。

### P1（上架後）

Google 日曆自動同步 → 堂數 → 訂閱（RevenueCat、20 位與 14 天門檻）→ 帳號綁定 → iOS（Apple 開發者帳號、Sign in with Apple、Universal Links）。

## 資料表設計

時間欄位一律存 UTC（`DATETIME(3)`）。id 用 BIGINT 自動遞增，對外不暴露的地方（邀請碼）用隨機字串。程式裡用中性名稱：provider（開課者）、client（上課者）。

```sql
users (
  id, display_name, role ENUM('provider','client'),
  locale VARCHAR(10),            -- zh-TW / en
  email NULL, created_at, deleted_at NULL
)
auth_identities (               -- 一個人之後可綁多種登入（P1）
  id, user_id, provider ENUM('google','line'), subject VARCHAR(255),
  UNIQUE(provider, subject)
)
refresh_tokens ( id, user_id, token_hash, expires_at, revoked_at NULL )

provider_settings (
  user_id PK, title VARCHAR(20),   -- 稱謂：教練 / 老師
  require_approval BOOL DEFAULT false,
  cancel_cutoff_hours INT DEFAULT 24,
  horizon_days INT DEFAULT 14,
  timezone VARCHAR(40) DEFAULT 'Asia/Taipei'
)

invite_codes ( id, owner_user_id, code CHAR(12) UNIQUE, revoked_at NULL )

pairings (
  id, provider_id, client_id,
  status ENUM('active','ended'), ended_by NULL, created_at, ended_at NULL,
  UNIQUE(provider_id, client_id)   -- 重新配對時把同一筆改回 active
)

slot_templates (
  id, provider_id, weekday TINYINT, start_time TIME, end_time TIME,
  slot_minutes INT, location VARCHAR(100) NULL, active BOOL
)
slots (
  id, provider_id, template_id NULL, start_at, end_at, location NULL,
  status ENUM('open','held','booked','closed'),
  UNIQUE(provider_id, start_at)    -- 重複產生也不會多一格
)

bookings (
  id, slot_id, provider_id, client_id,
  status ENUM('pending_approval','booked','cancel_requested',
              'provider_cancelled_unacked','cancelled','completed'),
  cancel_reason TEXT NULL, cancelled_by NULL,
  created_at, updated_at, version INT   -- 樂觀鎖，防雙方同時操作
)
booking_events (                 -- 只增不改的紀錄
  id, booking_id, actor_user_id, action, from_status, to_status,
  reason TEXT NULL, created_at
)

outbox (
  id, kind ENUM('push','calendar'), recipient_user_id, template_key,
  payload JSON, run_after, attempts, sent_at NULL, last_error NULL
)
scheduled_reminders ( id, booking_id, kind, run_at, done_at NULL )
device_tokens ( id, user_id, expo_token UNIQUE, platform, updated_at )
entitlements ( user_id PK, plan ENUM('free','pro'), expires_at NULL )  -- MVP 先全部 free、不限制
```

**時段狀態與預約的關係：** 預約時在同一個交易裡執行 `UPDATE slots SET status='booked' WHERE id=? AND status='open'`，影響筆數是 1 才新增 booking。需確認模式用 `held`。教練取消時時段立刻回到 `open`，學生期限內申請取消時時段維持 `booked`。

## API 清單

全部在 `/v1` 下，除登入外都要帶 JWT。權限一律在後端檢查（例如學生只能看已配對教練的時段）。

| 分類 | 方法與路徑 | 說明 |
| --- | --- | --- |
| 登入 | `POST /auth/google`、`POST /auth/line` | 傳 ID token，回 JWT；新使用者回 `needs_onboarding` |
|  | `POST /auth/refresh`、`POST /auth/logout` |  |
| 帳號 | `POST /me/onboarding` | 稱呼、角色、語系 |
|  | `GET /me`、`PATCH /me`、`DELETE /me` | 刪除帳號會取消未來預約並通知對方 |
|  | `PUT /me/device-token` | 上傳推播 token |
| 開課者設定 | `GET/PATCH /provider/settings` | 稱謂、確認模式、取消期限、開放範圍 |
| 邀請與配對 | `GET /me/invite`、`POST /me/invite/reset` | 我的邀請碼（QR 內容） |
|  | `GET /invites/{code}` | 配對確認頁用：對方稱呼與角色 |
|  | `POST /pairings`（body: code） | 確認配對 |
|  | `GET /pairings`、`DELETE /pairings/{id}` | 名單、解除配對 |
| 時段 | `GET/POST/PATCH/DELETE /provider/templates` | 每週模板 |
|  | `POST /provider/slots`、`PATCH /provider/slots/{id}` | 加開、關閉單一時段 |
|  | `GET /providers/{id}/slots?from&to` | 學生看週課表：只回「可預約」與「不可預約」，不回是誰 |
| 預約 | `POST /bookings`（body: slot\_id） | 預約 |
|  | `POST /bookings/{id}/approve`、`/reject` | 教練處理需確認的預約 |
|  | `POST /bookings/{id}/cancel`（body: reason） | 後端依身分與時間決定是直接取消、取消申請、還是教練取消 |
|  | `POST /bookings/{id}/cancel-request/approve`、`/reject` | 教練處理取消申請 |
|  | `POST /bookings/{id}/ack` | 學生確認教練取消 |
| 查詢 | `GET /today` | 今日頁資料（待處理＋今天的課＋下一堂） |
|  | `GET /bookings?from&to&status` | 週課表與歷史 |
|  | `GET /stats/monthly?months=6` | 每月上課堂數 |
| 其他 | `GET /app/config` | 最低支援版本、功能開關 |
| 網頁 | `GET /i/{code}`、`GET /.well-known/assetlinks.json` | 邀請落地頁與 App Links 驗證 |

「取消」只有一個入口是刻意的：App 不用自己判斷現在走哪條路，後端狀態機決定並回傳結果。App 顯示按鈕文字時（「取消」或「申請取消」）用 API 回傳的 `allowed_actions`，規則只寫一份。

## 測試與品質

- **狀態機單元測試（必做）：** 用表格式測試列出「目前狀態 × 動作 × 操作者 × 距開課時間」的每種組合與預期結果。特別測：期限前 1 秒 / 後 1 秒、教練與學生同時操作、已取消的再取消。時間用參數傳入，不直接讀系統時鐘。
- **整合測試：** Go 測試連到 docker 裡的 MySQL，跑「兩個學生同時預約同一格，只有一個成功」與「時段產生重跑不會重複」。
- **CI：** GitHub Actions，每次 push 跑 Go 測試與 App 的 TypeScript 型別檢查。
- **App 端：** 前期不寫自動化 UI 測試，用一份手動測試清單（預約、三種取消、配對、未安裝掃 QR、推播點擊跳轉、切換語言），每次出包前走一遍。
- **監控：** App 與後端都接 Sentry；後端的每個狀態改變都有 booking\_events 可查。

## 風險與第一週待辦

### 風險

| 風險 | 影響 | 對策 |
| --- | --- | --- |
| 第一次寫 React Native，卡在原生設定（登入 SDK、App Links、推播憑證） | M2、M3 延後 | 這些步驟照 Expo 官方文件一個一個接；每接一個就出一次 development build 在實機驗證 |
| Play 封閉測試湊不到 12 人 | 上架延後 | M3 結束就開始找教練與朋友，不要等到 M5 |
| 個人開發者帳號身分驗證花時間 | 卡 M5 | M0 就申請 |
| Google 日曆 OAuth 驗證要數週 | P1 延後 | M5 就送審 |
| 健身房不允許教練用外部工具 | 健身房教練用不了 | 先從自由教練與你認識的教練開始 |
| 時區與期限計算錯誤 | 錯扣堂、錯擋取消 | 只在後端算、全存 UTC、狀態機測試覆蓋邊界 |

### 第一週待辦

1. 註冊 Google Play 開發者帳號，開始身分驗證。
2. 買網域、建 GCP 專案。
3. 在 LINE Developers 建 LINE Login channel。
4. 建 GitHub repo（`app/`、`server/`、`web/`、`infra/`）。
5. 後端：docker-compose MySQL、Go 骨架、`/v1/health`。
6. App：`npx create-expo-app`、安裝 expo-dev-client、用 EAS 出第一個 Android development build 裝到手機。
7. 讓手機上的 App 打到本機 `/v1/health` 並顯示結果。

需要的話，我可以從 M1 的資料表 migration 與預約狀態機（含測試）開始幫你寫程式。
