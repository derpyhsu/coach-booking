# 交接：課到 Kado

寫於 2026-12-01。給接手的人和 AI 助手（Claude Code、Cursor、Codex）：先讀這份，再讀 `AGENTS.md`（指令和規則）和 `MOBILE-DESIGN.md`（設計規範），就能直接開工。

## 一句話

一位教練和他的學員用的一對一約課 App。Android 先上，iOS 之後。繁體中文和英文。不收款，只記堂數。

## 程式在哪裡

| Repo | 內容 |
|---|---|
| `github.com/derpyhsu/coach-booking` | 這個 App：`server/` Go API、`app/` Expo App、`infra/` 本機 MySQL、`design/` 設計過程、`docs/` 文件 |
| `github.com/derpyhsu/app-launch-kit` | 從點子到上架 Google Play 的流程技能包（skills），這個 App 就是照它做的。用 `node install.mjs <app 資料夾>` 裝進 App repo 的 `.claude/skills/` |

新帳號要能存取這兩個 repo（同一個 GitHub 帳號登入即可，或把新帳號加成協作者）。

## 文件地圖

| 檔案 | 用途 |
|---|---|
| `AGENTS.md` | 開發指令、規則（伺服器、App、驗證方式）。`CLAUDE.md` 指向它 |
| `MOBILE-DESIGN.md` | 設計規範：顏色、字、版面、每個畫面、動態 |
| `docs/SETUP-ACCOUNTS.md` | 測試伺服器（Zeabur）、Google / LINE 登入、Firebase 推播的申請教學 |
| `docs/PLAY-DATA-SAFETY.md` | Google Play「資料安全」表單怎麼填 |
| `docs/PHONE-TESTING.md` | 在 Android 手機上測試 |
| `docs/plan/requirements.md` | 使用者地圖與需求規劃 |
| `docs/plan/implementation-plan.md` | 實作計畫（順序和範圍） |
| `docs/plan/market-research.md` | 產品方向與市場分析（選這個題目的理由） |
| `docs/plan/ux-report-2026-11-24.md` | UX 驗證報告 |
| `design/` | 品牌方向（`brand-directions.html`）、`direction.md`、`system.md`、參考與評審紀錄 `review-1` 到 `review-6`、App 圖示原始檔 |
| `docs/showcase/` | 作品集截圖、影片和重錄腳本 |

以上文件原本放在舊帳號的 Claude Docs，已全部搬進 repo，以 repo 版本為準。

## 現況：已完成

全部推上 `main`，CI（伺服器測試、App 型別檢查）通過。

- 登入：開發用假登入可用。Google、LINE 伺服器端驗證已寫好，**App 端按鈕還沒接**（顯示「尚未開放」）。
- 教練：每週固定時段、開放 / 關閉時段、預約需要確認、取消需要同意、學生看到的稱呼。
- 學員：清單或週曆約課，預約確認單，取消（開課前 24 小時內要教練同意）。
- 今日頁：下一堂（hero）、等您回覆、今天還有、之後的課。
- 多位教練：學員可配對多位教練，時間撞到的時段不能約（伺服器回 409 `time_conflict`，App 顯示「跟某某的課撞時間」）。
- 堂數（選用）：教練可設定、加減、停止記堂數；上完一堂扣一堂，晚取消不扣。學員 / 教練個人頁有堂數、接下來的課、紀錄。
- 推播：預約、取消、回覆、堂數變更、開課前 1 小時提醒（走 Expo 推播；Android 要 Firebase，還沒設）。
- 配對：邀請碼、QR code（`coachbooking://invite/<code>`）、相機掃描。
- 意見回饋與刪除帳號申請（目前用 API 回覆，見 README）。伺服器已有公開網頁 `/privacy` 和 `/delete-account`，上架時填這兩個網址。
- 設計：方向 A「起跑線」，經過六輪評審修整；App 圖示、啟動畫面、logo 動畫。

## 產品決定（不要再重問）

- App 名稱：**課到 Kado**（2026-12-01 定案）。商店標題用「課到 Kado：教練約課・堂數管理」，中文放前面：Google Play 已有叫 KADO 的開發者，光用英文會撞名。上架前到智慧財產局查軟體類商標。程式代號 `com.derpyhsu.coachbooking`、scheme `coachbooking`、repo 名稱維持不變。
- **不做金流**。只記堂數，錢在 App 外處理。
- 上完一堂扣一堂；**晚取消不扣**；教練可以手動設定和加減。
- 開課前 **1 小時**推播提醒。
- **只做一對一**，不做團課。
- 學員可以有多位教練，時間衝突直接擋。
- 每位學員有自己的頁面（堂數、接下來的課、紀錄）。
- **不做地圖連結**：上課地點固定，用不到。
- 登入方式：**Google 和 LINE**。
- 設計方向：**A 起跑線**（深藍 + 一個橘色，斜 -14° 的起跑線）。
- 付費方案構想（還沒做）：只向教練收費。免費版 5 位學員、可約 14 天內；Pro 每月約 NT$150 到 300，學員無上限、可約 60 天、固定每週時段、堂數不足提醒、紀錄匯出、休假設定；之後可能有工作室方案。
- SEO / ASO：App 本身沒有 SEO，靠商店頁（ASO）和一個簡單的介紹網頁。關鍵字還沒定，上架前再研究。

## 待辦（照順序）

1. **Google Play 開發者帳號**：Derpy 自己申請中。新個人帳號上架前要先封閉測試（之前查到約 12 位測試者、連續 14 天，**以當下 Play Console 頁面為準**）。
2. **測試伺服器**：照 `docs/SETUP-ACCOUNTS.md` 部署到 Zeabur（Dev 方案約 US$5/月，有 14 天試用；備案 Railway Hobby）。免費方案閒置會睡，不適合。正式環境設 `APP_ENV=production`、不要開 `DEV_AUTH`。
3. **第一個測試 APK**：EAS build，App 的 API 網址指向 https 伺服器。
4. **Google 登入**：需要 Web client ID（給伺服器 `GOOGLE_CLIENT_IDS`），以及 Android client（要第一次 EAS build 的 SHA-1）。App 端接上登入按鈕。
5. **LINE 登入**：需要 Channel ID（`LINE_CHANNEL_ID`）和 callback URL；若用網頁 OAuth 交換 code，channel secret 只放伺服器環境變數。App 端接上。
6. **推播**：建 Firebase 專案，下載 `google-services.json` 放進 `app/` 並在 `app.json` 設 `android.googleServicesFile`；FCM V1 服務帳戶金鑰上傳到 expo.dev（Project settings › Credentials › Android）。
7. 上架前再檢查 `/privacy`、`/delete-account` 內容；簡單的管理後台、介紹網頁和商店素材、付費方案。

## 已知的小問題

- 教練看學員個人頁時，「接下來的課」每列又重複一次學員名字。
- 英文的長名字會被截斷。
- 實機上要再看字型、開關（switch）的樣子。
- 推入頁面的返回標題位置（stack header x 座標）在網頁和實機上不同，要實機確認。
- 清單日期標題可以改成「今天 / 明天」。
- 各個確認單的「取消 / 先不要 / 關閉」用字要統一成一個。

## 開發環境

照 `AGENTS.md` 的指令。補充幾個實際遇到的事：

- 網頁預覽沒有熱更新（`EXPO_OFFLINE=1 CI=1 npx expo start --web --port 8081`），改了 App 要重開。
- 新增畫面路由後要重開 Expo，typed routes 才會重新產生，否則 `npm run typecheck` 會錯。
- 伺服器時間一律用 `s.now()`，包括寫入資料庫的 `created_at`。
- 整合測試在 `server/internal/api/flow_test.go`，新行為要加測試。
- 雲端容器裡 docker 卡住時：強制結束 containerd / dockerd 再重開。

## 安全規則

- **不要把密鑰貼在聊天裡**：LINE channel secret、Firebase 服務帳戶 JSON、`JWT_SECRET`。這些只放伺服器環境變數或 expo.dev。ID 類（client ID、channel ID）和 `google-services.json` 可以分享。
- 不要 commit 密鑰（`.env`、金鑰、keystore）。
- AI 助手不會幫忙輸入密碼，登入和驗證碼由本人操作。
- 作品集只用假資料。

## 作品集

`docs/showcase/`：4 張截圖、1 支 13.6 秒影片，每張附 20 字內說明，見該資料夾的 README。

## 給新的 AI 助手的開場

> 請先讀 `docs/HANDOFF.md`、`AGENTS.md`、`MOBILE-DESIGN.md`。用繁體中文跟我說話，我不是工程師。我們從「待辦」第 N 項開始。
