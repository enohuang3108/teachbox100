# 抽籤

課堂點名、分組用的抽籤工具，入口在 `/draw`。轉盤：輸入名單、轉動，結果出現在名單裡並記進「已抽出的名單」。
`/draw` 是一座 3D 島，點名牌或模型就進那一種的設定（轉盤、扭蛋機、爬格子、一番賞、骰子）。爬格子在 3D 彈珠台上玩（拉彈簧發射，沿透明彎管滾下來），一番賞在抽籤攤的斜台上點籤、籤飄到畫面前撕開，骰子在島上的骰盤裡擲。扭蛋機：按「轉扭蛋」掉出一顆，「打開」才顯示名字並記進紀錄，再按「繼續抽」。舊網址 `/draw/lottery` 會永久轉到扭蛋機。

## Sub-features

- `wheel`：轉盤轉完顯示「抽到了」，結果是名單裡的人，已抽出名單多 1 列
- `wheel-start`：轉盤與扭蛋機都用老師輸入的名單開始
- `gacha`：轉扭蛋 → 打開揭曉並記進紀錄 → 抽完 → 全部放回
- `ladder`：爬格子「爬下一位」發射一顆，到底就翻開那塊木牌，全部到底後結果一行一行跳出，每人對到不同結果
- `dice`：三顆文字骰擲出後，每顆都是骰面上的字
- `ichiban`：選籤、「直接揭曉」，票上是老師設定的獎項
- `redirect`：`/draw/lottery` 回 308 轉到 `/draw/gacha`

## How to get to it (user POV)

- 首頁「抽籤」卡 → `/draw` → 轉盤（`/draw/wheel`）或扭蛋機（`/draw/gacha`）
- 轉盤與扭蛋機：進頁面就是設定卡，名單框「名單，一行一個」→「開始」
- 爬格子（`/draw/ladder`）、骰子（`/draw/dice`）、一番賞（`/draw/ichiban`）：一樣從島上點進去，進頁面就是設定卡 →「開始」

## Driving it with Playwright

Preconditions: baseline。

- `.factory/verify drive draw wheel` → 「抽到了」區塊含小明或小華，`complementary「已抽出的名單」` 有 1 個 `li`
- `.factory/verify drive draw wheel-start` → 兩個單元都進到遊戲畫面
- `.factory/verify drive draw gacha` → trace 依序看得到掉出一顆、揭曉名字、都抽完了、全部放回
- `.factory/verify drive draw redirect` → 回應是 308，Location 指向 `/draw/gacha`
- `.factory/verify drive draw ladder` → `ladder-result` 有名字，「結果」清單沒有剩下「？」
- `.factory/verify drive draw dice` → `dice-result` 的三個字都在設定的骰面裡
- `.factory/verify drive draw ichiban` → `output` 顯示「抽中…賞：」加設定的內容
- 截圖：`_draw.png` 與 `_draw_<單元>.png`

## Gotchas

- 玩到一半開設定：沒改就「繼續」，改了名單才變「重新開始」，旁邊有「不改了，繼續」
- 扭蛋機的「已抽出的名單」預設收著，轉盤的預設打開
- 爬格子開場彈珠自己進管子；輪到誰先出場亮名字（約 1.6 秒），出場卡收掉後按鈕才能按
- 轉盤的停格與扭蛋的物理落點是隨機的；斷言只看「結果在名單裡」，不看是誰
- 設定卡要等 hydrate 完才出現；一直沒出現時，先查是不是 dev 在測試中途重新編譯（`web.log` 的 `Compiled`、trace 裡的 `[Fast Refresh] performing full reload`）
- 球池堆疊、開蛋動畫是否順暢屬於真機驗收（`docs/testing.md`），headless 截圖不算數
