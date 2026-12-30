# 計時器、噪音計、計分板

課堂上直接開來用的三個工具：`/timer` 倒數（另有考試模式）、`/noise` 用麥克風看教室多吵（安靜就有動物走到草地上，太吵就跑掉）、`/scoreboard` 各組加減分，也能開連線搶答讓學生用手機按鈴。

## Sub-features

- `timer`：開始 → 暫停鈕出現 → 重設後回到可開始
- `noise`：安靜約 6 秒來第一隻動物，聲音大時顯示「太吵了」、動物全部跑掉；按「離開」確認後停止麥克風
- `noise-blocked`：麥克風被拒絕時，告訴老師怎麼處理
- `score`：點組別加 1 分，改成一次 5 分後照新的分數加

## How to get to it (user POV)

- 首頁目錄「工具」→「計時器」「噪音計」「計分板」卡
- 計時器、計分板：「開始使用」→「下一步」→「開始」／「開始計分」。噪音計：一進頁面就是設定頁（左邊草地、右邊設定卡），可以先按「允許使用麥克風」授權，按「開始」就開始；離開鈕在左上角
- 搶答：計分板設定打開「連線搶答」→ 學生掃 QR 到 `/scoreboard/join`

## Driving it with Playwright

Preconditions: baseline。`noise` 在頁面裡換成合成音，不用真的麥克風。

- `.factory/verify drive tools timer` →「暫停」出現；按「重設」後舞台上是「開始」
- `.factory/verify drive tools noise` → 安靜時出現「草地上有 1 隻動物」；大聲後 `output` 出現「太吵了」、變回「草地上還沒有動物」；離開後音軌是 `ended`
- `.factory/verify drive tools noise-blocked` → 顯示「瀏覽器擋住了麥克風。」
- `.factory/verify drive tools score` → `[data-score-value]` 從 1 變 6
- 截圖：`_timer.png`、`_scoreboard.png`（介紹頁）、`_noise.png`（設定頁）

## Gotchas

- 計時器剛開始時，正在關閉的設定對話框裡還有一顆「開始」；只看 `#game-stage` 裡的
- 連線搶答不在 map 裡：`LIVE_WEBRTC=1` 才跑，會連公開 relay，結果看 relay 狀況
- 噪音計測試關掉 WebGL，畫面是音量柱；3D 草地與動物走位看 `lib/noise/meadow.test.ts`，外觀用實機看
- 真實麥克風授權、環境音量、響鈴聲、手機斷線重連屬於真機驗收
