# Google Play 資料安全表單填答指南

Nov 24, 2026 · @Derpy

## 怎麼用這份指南

上架時照著下面的表格勾選就好，大約 15 分鐘。答案是依照目前程式實際收集的資料整理的，之後新增功能（例如付費、位置）要回來更新。

1. 在 Play Console 進入「應用程式內容」（App content），依序完成「隱私權政策」、「資料安全性」（Data safety）、「刪除帳戶」三項。
2. 事先準備兩個網址（伺服器架好後才會有，`<網域>` 換成實際網址）：
   - 隱私權政策：`https://<網域>/privacy`
   - 刪除帳戶：`https://<網域>/delete-account`
3. 表單是英文介面，下面每題都附上英文題目方便對照。

## 第一部分：總題

| 題目（英文介面） | 要選 | 為什麼 |
| --- | --- | --- |
| Does your app collect or share any of the required user data types? | Yes | 我們收集名字、Email、約課紀錄等 |
| Is all of the user data collected by your app encrypted in transit? | Yes | App 和伺服器之間全程 HTTPS，正式版 App 強制要求 https |
| Which of the following methods of account creation does your app support? | OAuth（Google、LINE 登入） | 沒有帳號密碼登入 |
| Delete account URL | `https://<網域>/delete-account` | 頁面說明 App 內刪除步驟，也有網頁申請表單 |
| Do you provide a way for users to request that some or all of their data is deleted, without requiring them to delete their account? | Yes | 可以在「意見回饋」申請；名字也能自己改 |
| Has your app successfully completed an independent security review? | No | 選填，目前沒有做 |
| Is your app designed for children / Families policy? | No（目標年齡 18 歲以上或 13 歲以上） | 政策寫明不是為 13 歲以下設計 |

推播經過 Expo 和 Google FCM、登入經過 Google 和 LINE，它們是替我們提供服務的廠商，Play 的定義裡不算「分享」，所以下面全部只勾「收集」。

## 第二部分：逐項資料類型

只勾下表列出的類型，其他（位置、財務、健康、照片、通訊錄、瀏覽紀錄等）都不勾。每一項都選「Collected」、不選「Shared」，「Processed ephemerally」選 No。

| Play 分類 | 資料類型 | 我們的對應資料 | 必填或選填 | 用途（Purposes） |
| --- | --- | --- | --- | --- |
| Personal info | Name | 顯示名稱 | Required | App functionality, Account management |
| Personal info | Email address | Google 帳號的 Email；網頁申請時留的聯絡方式 | Optional | Account management |
| Personal info | User IDs | Google / LINE 帳號識別碼、我們的使用者編號 | Required | App functionality, Account management |
| Messages | Other in-app messages | 意見回饋內容、取消原因 | Optional | App functionality, Developer communications |
| App activity | Other actions | 配對、預約、取消的紀錄，教練的開放時段與地點 | Required | App functionality |
| Device or other IDs | Device or other IDs | 推播通知用的 Expo 推播代碼 | Optional（不開通知就不收） | App functionality |

不用勾的：相機掃 QR code 只在手機上辨識、不上傳；伺服器紀錄的 IP 只用於安全和登入次數限制，不推算位置，Play 不要求申報。

## 上架前要回頭更新的地方

- [ ] 伺服器網域確定後，把上面兩個網址填進 Play Console。
- [ ] 隱私權政策寫了「伺服器紀錄最多保存 30 天」，選主機時要把日誌保存期間設成 30 天內。
- [ ] 隱私權政策要寫明開發者是誰（個人或公司名稱），和 Play 開發者帳號上的名字一致。目前只寫「課到 Kado」，申請帳號時一起補。
- [ ] 之後加了付費、分析工具（例如 Firebase Analytics）或錯誤回報（例如 Sentry），這份表單和政策都要更新。
- [ ] 上 iOS 時，Apple 的「隱私標籤」可以照第二部分同一張表填。
