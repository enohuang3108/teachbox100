# 首頁

老師從 `/` 出發：開場四座浮島（城堡戰、全線通車、教學大富翁、抽籤），往下捲鏡頭一站一站飛過去，
火車開到終點，最下面就是「找教具」：24 個單元分工具、教學、遊戲三欄，用類型、人數、玩法三組標籤篩選，怎麼按都找得到東西；
進單元再回來，選的還在。開場標題下面與右上角的「找教具」都直接跳到這裡。
跑不動 3D 的裝置看靜態圖，頁面結構一樣。

## Sub-features

- `grid`：首頁 `#games` 的連結剛好是 24 個單元加 `/coin`；`/draw` 列 5 個子單元、`/coin` 列 6 個
- `filter`：三組標籤一起選、再按一次取消、一次清除；進單元再回來選的還在
- `still`：拿不到 WebGL 時停在靜態圖，四座島點得進單元，沒有特效按鈕
- `scene`：3D 準備好後換上畫布，特效按鈕、跳到找教具、點進單元，離開首頁會收掉畫布

## How to get to it (user POV)

- 打開 `https://teachbox100.com/`；每一頁左上角的 logo 都會回到這裡
- 分類頁：抽籤島 → `/draw`；「找教具」最下面的「認識金錢」→ `/coin`

## Driving it with Playwright

Preconditions: baseline。

- `.factory/verify drive home grid` → 三個頁面的連結清單與預期完全相同
- `.factory/verify drive home filter` → 標籤選了之後，不符合的淡掉（手機收起來）
- `.factory/verify drive home still` → 畫面上是靜態圖，看不到 `<canvas>`
- `.factory/verify drive home scene` → trace 裡看得到畫布、目錄，最後到 `/noise`

## Gotchas

- `grid` 一個案例裡冷編譯三個路由，dev 第一次跑會比較慢（spec 用了 `test.slow()`）
- 新增單元時，`grid` 的預期清單要跟著改（`e2e/home.spec.ts`），這是故意的合約
- `.home[data-scene="ready"]` 是 3D，`html[data-home-still]` 是靜態圖；headless 沒有 GPU，跑久了會自己退回靜態圖
- 改了首頁文字、單元標題或四站的標語，要重跑 `uv run scripts/home-assets.py`，否則新字會去抓整片完整字型（`e2e/home.spec.ts` 會紅）
- 視覺基準線截的是靜態圖（`e2e/without-webgl.ts`）
