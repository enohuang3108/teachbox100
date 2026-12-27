# 全線通車

`/rail-rush`：全班一起幫火車鋪鐵軌到車站。困難模式要先答對題目拆樹拿木材，鋪一格花一根；簡單模式沒有木材。火車開到沒有鐵軌的地方就失敗。答題時火車不停；一局 1–10 關，進站直接接下一關。

## Sub-features

- `play`：困難模式，答對拆樹拿木材、答錯沒有處罰、鋪軌花木材，沒鋪到車站就失敗，再玩一次換新局
- `settings`：遊戲中只改輔助接著玩，改難度要重新開始，反悔回到原本那一局；簡單模式不顯示木材

- 多人：設定選「多人」→「讓學生加入」→ 學生開 `/rail-rush/join#<房號>`；要連外網的 relay，跑 `LIVE_WEBRTC=1 pnpm test:e2e e2e/rail-rush-live.spec.ts`

## How to get to it (user POV)

- 首頁全線通車那座島，或目錄「遊戲」→「全線通車」卡
- 進頁面就是設定卡，上方分頁「題庫／遊戲設定／輔助」→「開始遊戲」

## Driving it with Playwright

Preconditions: baseline。spec 關掉 WebGL 與朗讀，用 `page.clock` 推時間。

- `.factory/verify drive rail-rush play` → 點 `[data-cell="tree"]` 跳出 `dialog「全班題目」`；答對後「木材 × 3」變「× 5」；最後 `[data-quest-result]` 是「闖關失敗」
- `.factory/verify drive rail-rush settings` → 反悔後局面不變，改難度才重新開始
- 截圖：`_rail-rush.png`（設定卡）

## Gotchas

- 地圖比螢幕大，只露一半的格子會點到頂列；挑整格都在畫面內的點
- 時間是推的，影片裡火車會跳著走，不代表實際速度
- journey 跑的是沒有 3D 的版本；火車與鏡頭的演出要用真 GPU 另外看
