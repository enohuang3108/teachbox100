# 認識金錢

`/coin` 底下六個單元：認識新臺幣、等值換算、計算金錢價值（數桌上的錢）、付款（照價格選錢）、購物（把商品放進籃子再付錢）、找零。
場景都是首頁那個 3D 世界的一角。認識新臺幣一進來就能點；其他五個一進頁面就是設定頁（左邊場景、右邊設定卡），按「開始練習」就出題。

## Sub-features

- `value`：`/coin/value` 設定卡按「開始練習」後出題；圓鈕浮在場景上，沒有「重新開始」「暫停」；「離開」先確認才回設定頁
- `pay`：`/coin/pay` 同上
- `change`：`/coin/change` 同上
- `introduction`：列出九種面額，點每一種都打開圖文介紹
- `equivalent`：設定裡關掉的硬幣面額會記住
- `buy`：桌機拖放、手機點選商品，都加入籃子並更新總金額

## How to get to it (user POV)

- 首頁目錄切到「自己練習」→ 單元卡，或最下面的「認識金錢」→ `/coin` → 單元卡 → 設定卡「開始練習」
- 認識新臺幣：進頁面直接點一種面額

## Driving it with Playwright

Preconditions: baseline。測試的 `openSetup` 會關掉 WebGL，所以走的是平面備援；3D 場景要另外截圖看。

- `.factory/verify drive coin value`（`pay`、`change` 相同）→ 出題後看得到「換一題」，離開後回到設定卡
- `.factory/verify drive coin introduction` → 九種面額各打開一個圖文介紹
- `.factory/verify drive coin equivalent` → 重新整理後，關掉的面額還是關的
- `.factory/verify drive coin buy` → 籃子收到商品，總金額跟著變
- 截圖：`_coin_<單元>.png`

## Gotchas

- `change` 只驗到出題，找錢的對錯判斷靠單元測試
- 剛 `pnpm install` 的 worktree 第一次 dev 編譯 `/coin/value` 會超過 30 秒，`page.goto` 被中斷、「開始練習」鈕停在 disabled（沒 hydrate）；`drive` 的 prewarm 先打過一次就好
