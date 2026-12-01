# 教練約課：測試伺服器、登入和推播設定教學

Nov 25, 2026 · @Derpy

## 總覽

這份文件有五件事，都要用你本人的帳號申請。建議照這個順序做，Google Play 審核最久，所以排第一個：

1. **Google Play 開發者帳號**：身分驗證要等幾天，今天就送出。
2. **測試伺服器（Zeabur）**：開好帳號，我就把伺服器放上去，你的手機才能真的用 App。
3. **推播（Firebase）**
4. **Google 登入（Google Cloud）**
5. **LINE 登入（LINE Developers）**

**什麼可以傳給我、什麼不行：**

| 可以直接貼在對話裡 | 不要貼給任何人，自己填到後台 |
| --- | --- |
| 各種「ID」：用戶端 ID、Channel ID、專案 ID | 密碼、驗證碼 |
| `google-services.json` 這個檔案 | Channel secret、服務帳戶金鑰（.json）、JWT\_SECRET |

密鑰類的東西只要填在 Zeabur 或 Expo 的設定頁就好，我不需要看到內容。

## 測試伺服器

建議用 **Zeabur 的 Dev 方案**，每月約 5 美元，前 14 天免費試用。它有中文介面，可以直接從 GitHub 部署，也能一鍵加 MySQL。開發階段先用這個，正式上架前再看要不要升級。

| 方案 | 每月 | 適合 | 缺點 |
| --- | --- | --- | --- |
| [Zeabur Dev](https://zeabur.com/pricing)（建議） | 約 US$5，14 天試用 | 24 小時開著、中文介面 | 要綁信用卡 |
| [Railway Hobby](https://docs.railway.com/pricing/plans)（備案） | US$5，含 US$5 用量 | 同上，英文介面 | 英文 |
| 你自己的電腦 | 免費 | 只是偶爾試一下 | 電腦要開著，手機要連同一個 Wi-Fi |

Zeabur 的免費方案沒人用時會自動睡著，重新打開要等一下，所以不建議。價格以官方頁面當下為準。

**你要做的：**

1. 到 [zeabur.com](https://zeabur.com)，用你的 GitHub 帳號登入。
2. 訂閱 Dev 方案，付款資料你自己填。
3. 建立一個專案，名稱打 `coach-booking`。地區選離台灣最近的，例如東京或香港。
4. 做到這裡跟我說一聲。接下來加 MySQL、部署伺服器、填設定，我可以在你電腦的 Claude 瀏覽器裡陪你一步一步點。只有密碼和密鑰要你自己打。

部署好之後，我會打包一個「測試版 App」（APK），裡面已經指向這台伺服器。你只要在手機上安裝就能用，不用開電腦。

## Google Play 開發者帳號

今天就可以申請。以下是我知道的大方向，費用和規定會變，一切以 Play Console 頁面當下寫的為準。

1. 到 [Play Console 註冊頁](https://play.google.com/console/signup)，用你會長期使用的 Google 帳號登入。不要用公司帳號。
2. 帳號類型：
   - **個人**：最快。沒有公司的話選這個。
   - **機構**：要公司的 D-U-N-S 編號，準備時間較長。
3. 繳一次性註冊費（過去是 25 美元）。
4. 依畫面做身分驗證，可能包括上傳證件、驗證手機號碼，以及用 Android 手機上的 Play Console App 驗證裝置。
5. 個人的新帳號通常要先做「封閉測試」，才能正式上架。以前的規定是至少 12 位測試者、連續 14 天，實際數字以頁面為準。

**現在可以先做的：** 開始找測試者，例如認識的教練和學生。每一位都需要 Android 手機和一個 Gmail。

- [ ] 送出 Play Console 註冊
- [ ] 身分驗證通過
- [ ] 準備測試者名單

## Google 登入

做完後要給我兩個「用戶端 ID」，都以 `.apps.googleusercontent.com` 結尾，可以直接貼在對話裡。Google 常改介面名稱，找不到按鈕就截圖給我。

1. 到 [Google Cloud Console](https://console.cloud.google.com)，建立新專案，名稱 `coach-booking`。
2. 左邊選單「API 和服務」→「OAuth 同意畫面」（新版叫「Google Auth Platform」）：
   - 使用者類型：**外部**
   - 應用程式名稱：**課到 Kado**
   - 支援電子郵件：你的 Gmail
3. 「憑證」（或「用戶端」）→「建立 OAuth 用戶端 ID」：
   - 類型：**網頁應用程式**
   - 名稱：`coach-booking-server`
   - 網址欄位都空著，按建立
   - **把「用戶端 ID」貼給我**。「用戶端密鑰」不用給我。
4. 再建一個 OAuth 用戶端 ID：
   - 類型：**Android**
   - 套件名稱：`com.derpyhsu.coachbooking`
   - SHA-1 應用程式簽章：**先等我**。我打包第一個測試版時會給你這串字，上架後還要再加一個 Google Play 的。
5. 同意畫面的「測試使用者」裡加入你自己和測試者的 Gmail。還在「測試中」狀態時，只有這些人能用 Google 登入。

## LINE 登入

做完後要給我「Channel ID」，是一串數字。「Channel secret」不要給任何人，之後你自己填到伺服器設定裡。

1. 到 [LINE Developers Console](https://developers.line.biz/console/)，用你的 LINE 帳號登入。第一次會請你填開發者名稱和 email。
2. 建立 **Provider**：名稱打 **課到 Kado**，或你的工作室名稱。這個名字會出現在使用者登入時的 LINE 同意畫面上。
3. 在 Provider 裡建立新 channel：
   - 類型：**LINE Login**
   - 地區：**Taiwan**
   - Channel name：**課到 Kado**
   - App types：勾 **Native app** 和 **Web app**
4. 到 **Basic settings** 頁，把 **Channel ID** 貼給我。
5. 到 **LINE Login** 頁：
   - Android package name：`com.derpyhsu.coachbooking`
   - Callback URL：先留空，我之後給你
6. channel 剛建好時是 **Developing** 狀態，只有加進 **Roles** 的人能登入。測試時把自己加進去就好，上架前再按 **Publish**。

這個 App 只需要 LINE 的名字，不需要 email，所以 email 權限不用申請。

## 推播（Firebase）

Android 的推播是由 Google 的 Firebase 送出，所以要做兩件事：給我一個設定檔，另外把一把金鑰上傳到 Expo。步驟參考 [Expo 官方文件](https://docs.expo.dev/push-notifications/fcm-credentials)。

**A. 建立 Firebase 專案，拿設定檔**

1. 到 [Firebase Console](https://console.firebase.google.com)，用跟 Google 登入同一個 Google 帳號。新增專案時可以直接選剛剛在 Google Cloud 建的 `coach-booking`。Google Analytics 可以關掉。
2. 專案首頁按「新增應用程式」→ **Android**，套件名稱打 `com.derpyhsu.coachbooking`，其他欄位留空。
3. 下載 **google-services.json**，直接傳給我。這個檔案可以放進程式碼，不是密鑰。

**B. 建立推播金鑰，上傳到 Expo（這個不要傳給我）**

1. Firebase 專案的「設定」（齒輪）→ **服務帳戶**。
2. 按 **產生新的私密金鑰** → **產生金鑰**，會下載一個 .json 檔。這是密鑰，放在電腦安全的地方就好。
3. 到 [expo.dev](https://expo.dev) 登入，進入 coach-booking 專案 → **Project settings** → **Credentials**。
4. **Android** 那一欄選 **Add application identifier**，打 `com.derpyhsu.coachbooking`。
5. 在 **Service credentials** → **FCM V1 service account key**，按 **Add a service account key**，上傳剛剛那個 .json，按 **Save**。

如果 expo.dev 上還看不到 coach-booking 專案，跟我說一聲，我先幫你建。

- [ ] Zeabur 專案建好
- [ ] Google 網頁用戶端 ID 給 Claude
- [ ] LINE Channel ID 給 Claude
- [ ] google-services.json 給 Claude
- [ ] FCM 金鑰上傳到 Expo
