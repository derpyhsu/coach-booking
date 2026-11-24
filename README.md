# coach-booking

教練約課 App（Android 先，iOS 後）。

- `server/` Go 後端（API + 背景工作）
- `app/` Expo（React Native）App
- `web/` 邀請落地頁、App Links 驗證檔、隱私權政策
- `infra/` 部署設定

需求與計畫文件在 Claude Docs。

## 本機跑後端

```bash
docker compose -f infra/docker-compose.yml up -d   # 啟動 MySQL
cd server && go run ./cmd/api                      # 啟動 API（自動建立資料表）
curl localhost:8080/v1/health                      # {"status":"ok"}
```

測試：`cd server && go test ./...`
