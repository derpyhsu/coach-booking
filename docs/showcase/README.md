# 作品集素材

全部是假資料（陳教練、林老師、小安、王小明、李小美；城東運動中心 2F、河濱皮拉提斯教室），沒有真實姓名、網址或金鑰。截圖是 390×844 的 2 倍圖。

| 檔案 | 說明 |
|---|---|
| `coach-1.png` | 學員依教練空檔直接預約 |
| `coach-2.png` | 確認時段與取消規則再送出 |
| `coach-3.png` | 預約完成，首頁立刻看到下一堂 |
| `coach-4.png` | 教練一眼處理學員的取消申請 |
| `coach-booking.mp4` | 13.6 秒，780×1688，H.264 無聲：開場 logo 動畫，接著學員約一堂課 |

## 重錄

`showcase.js` 用開發登入建立假資料，再用 Playwright 截圖和錄影（Chromium 以 `--force-device-scale-factor=2` 啟動，影片用 CDP screencast 抓影格，不用 Playwright 的 `recordVideo`，否則畫面只佔四分之一）。

1. 用全新的資料庫啟動 API（`DEV_AUTH=1`）和網頁預覽（port 8081），見 `AGENTS.md`。
2. `node docs/showcase/showcase.js /某個空資料夾`
3. 用 ffmpeg 把影格接成影片，並剪掉開頭到第一個深藍 logo 影格（約 1.2 秒）：

```bash
ffmpeg -f concat -safe 0 -i OUT/frames.txt -vsync vfr -c:v libx264 -pix_fmt yuv420p -crf 20 -an tmp.mp4
ffmpeg -ss 1.2 -i tmp.mp4 -c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart coach-booking.mp4
```
