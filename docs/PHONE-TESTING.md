# 在 Android 手機上測試

給 Windows 電腦 + Android 手機。電腦和手機要連同一個 Wi-Fi。

分兩級：

| | 第 1 級：Expo Go | 第 2 級：開發版 App |
|---|---|---|
| 能測 | 所有畫面、動畫、震動、QR code 掃描 | 以上全部，再加推播通知 |
| 需要 | 手機裝 Expo Go | Expo 帳號（免費）、多等一次雲端打包 |
| 時間 | 約 30 分鐘（第一次） | 再加約 30 分鐘 |

先做第 1 級。

## 第 1 級：用 Expo Go

### 1. 電腦安裝工具（只要一次）

- [Git](https://git-scm.com/download/win)
- [Node.js LTS](https://nodejs.org/)
- [Go](https://go.dev/dl/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
  （裝完要打開它，等左下角變綠色）

### 2. 下載專案

開啟 PowerShell：

```powershell
git clone https://github.com/derpyhsu/coach-booking.git
cd coach-booking
```

### 3. 啟動資料庫和伺服器

```powershell
docker compose -f infra/docker-compose.yml up -d
cd server
$env:JWT_SECRET="dev-secret-dev-secret-dev-secret-0123"
$env:DEV_AUTH="1"
go run ./cmd/api
```

看到 `listening on :8080` 就好了。這個視窗不要關。

### 4. 讓手機連得到電腦

另開一個 PowerShell，查電腦的區網 IP：

```powershell
ipconfig
```

找「Wi-Fi」那段的「IPv4 位址」，例如 `192.168.1.23`。

Windows 第一次會跳出防火牆詢問，選「允許」。沒跳出來的話，到
「Windows 安全性 → 防火牆 → 允許應用程式通過防火牆」，讓 `api.exe`（或
`go`）在私人網路可以連線。

### 5. 啟動 App

```powershell
cd coach-booking\app
copy .env.example .env
notepad .env
```

把 `EXPO_PUBLIC_API_URL` 改成 `http://192.168.1.23:8080`（換成你的 IP），存檔。

```powershell
npm install
npx expo start
```

畫面上會出現一個 QR code。

### 6. 手機打開

1. Google Play 安裝 **Expo Go**。
2. 打開 Expo Go，掃電腦畫面上的 QR code。
3. 登入頁用「開發用登入」：隨便填一個代號和名字。

想同時看教練和學生：用兩支手機，或一支手機加電腦瀏覽器（在 `npx expo
start` 的視窗按 `w`）。

**不需要登入 Expo 帳號**，所以公司防毒擋住 Expo 登入不影響這一級。

## 第 2 級：測推播通知

Expo Go 收不到推播，要打包一個「開發版」App：

```powershell
npm install -g eas-cli
eas login            # 需要 Expo 帳號（免費），密碼請自己輸入
cd app
eas init             # 建立專案，會在 app.json 寫入 projectId
eas build --profile development --platform android
```

打包在雲端進行，完成後會給一個下載連結，用手機打開並安裝。之後：

```powershell
npx expo start --dev-client
```

用剛裝好的 App 掃 QR code。到今日頁按「開啟通知」，再用另一個帳號預約或
取消，就會收到通知。

## 常見問題

- **手機一直轉圈、連不到：** 檢查手機和電腦是否在同一個 Wi-Fi、`.env`
  的 IP 對不對、防火牆是否允許 8080。公司 Wi-Fi 常會擋裝置互連，可以改用
  手機熱點。
- **`npx expo start` 的 QR code 掃了沒反應：** 試試 `npx expo start --tunnel`。
- **改了 `.env` 沒生效：** 停掉 `npx expo start`，再用 `npx expo start -c`
  重開。
