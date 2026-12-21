---
name: whiteboard-perf
description: TeachBox100 頁面在學校電子白板上的效能 —— 載入目標、量法、three.js 單元頁已做的優化，以及把單元搬到自己的 WebGL 引擎（lib/gl、components/*-lite）的步驟與坑。動載入速度、記憶體、字型、3D 載入或 worker，或把一個單元搬到自己的引擎之前讀。
---

# 白板效能

學校電子白板 CPU、GPU 都弱。所有效能工作都以白板為準，同時**效能好的設備不能變差**（降畫質只在弱機觸發）。

## 目標與已定案的取捨

- 單元頁 3D 第一次出現 < 0.5 秒，首頁 < 0.3 秒（白板條件、直接開網址）。
- 3D 要真的畫，不做 3D 預渲染圖。靜態圖只在拿不到 OffscreenCanvas／WebGL2 或顯示卡被收走時才用，一般瀏覽器**不下載**（CSS 背景圖掛在 `html[data-*-still]` 底下）。
- 壓到 0.5 秒內的頁面不蓋筆刷轉場（從 `WIPE_PAGES` 拿掉）。
- 樹、石頭、藤蔓等環境可以用 seed 在 worker 裡長，不必存進場景檔；同一個 seed 要跟 three.js 版長得一樣（`lib/gl/cannon-ivy.test.ts` 那種對照測試）。
- 算數商品單元之後整個重做，它的 glb 不動。設定卡不寫進 HTML。

數字與每輪做了什麼記在 `docs/seo/history.md` 的「學校電子白板條件」，新的量測結果也加在那裡。

## 量測

1. 用正式版量：`NEXT_DIST_DIR=.next-perf pnpm build`，`next start -p 3198`。dev 的數字不能用。
2. 先看 `uptime`，平均負載 6 以上就等。負載高時兩版都會慢到 2 倍，只能看同一輪裡的 A/B。
3. 新舊兩版**輪流**量、取中位數，單次量測不算數。
4. 選對腳本（參數寫在各檔開頭）：
   - `scripts/perf-units.mjs`：three.js 單元頁的 FCP、設定卡、第一格，兩個 port 對照。
   - `scripts/perf-first3d.mjs`：錄螢幕抓第一個 3D 像素，hard（開網址）與 nav（站內換頁）兩種進頁。
   - `scripts/perf-play.mjs`：打一整局，主執行緒最長一格、3D 最長一格、每格繪製次數、heap。
   - `scripts/perf-scroll.mjs`：首頁一路捲到目錄。
5. 白板條件是主執行緒 CPU 4 倍、20 Mbps。Chrome 不能對 worker 節流，worker 引擎的網址要帶 `?slow=4`。CPU 節流模擬不了 GPU，最後要看真機。
6. 3D 畫好不等於上畫面：先看 FP／FCP，再怪引擎。

## three.js 單元頁的規則

- 模組最上層不放副作用（提早 `import()`、`new Image().src`、`new Howl`）：Next 預抓別頁時會執行那頁的模組。必要時加 `location.pathname` 判斷。
- 3D 頁等第一格畫出來才開 service worker、PostHog 與預抓。
- 畫質一律走 `lib/three-quality.ts`：記憶體 4 GB 以下或掉格才降畫布像素與陰影貼圖，陰影只在投影的東西動了才重畫。
- 大套件延後到用的那一刻（SheetJS 只在匯入或下載範本時載）。
- 字型：單元頁用 `scripts/unit-fonts.py` 做的兩個小字型；介面字改了要重跑（首屏字有變先跑 `scripts/fonts/collect-first-view.mjs`），`e2e/unit-fonts.spec.ts` 會擋。3D 畫布寫字用 `lib/canvas-font.ts`，不要直接 `document.fonts.load` 完整字型（會抓整片）。
- 第一屏以下的區塊加 `content-visibility: auto`，首屏排版才不會卡住第一次上畫面。

## 自己的引擎

three.js 單元頁卡在「下載 three.js＋現場組場景」，白板上約 1.4 秒。自己的引擎把這段換成：

`<head>` 的啟動程式（1–2 KB）不等 CSS 與 React → 開 worker、fetch 場景檔 → 串流轉交 worker → OffscreenCanvas 上照畫面大小順序收一份畫一份。

- `lib/gl/`：共用的 renderer（toon／flat／instanced、Lambert、rim、陰影、相機與光源的視錐剔除）、Node 場景樹（API 照 three.js）、`shell.ts`（主執行緒：啟動、預熱、收掉）、`worker-shell.ts`（worker 骨架：出錯回報、`?slow=N`、第一格時間）。單元只寫自己的場景與動畫。
- 場景檔由 three.js 版**匯出**，不是重畫一份：`scripts/launcher/export-*.mjs` 在瀏覽器裡跑 three.js 版、把場景攤平。平面著色的形狀不存法線、頂點共用，meshopt＋gzip（`pack.mjs`），靜態物件按材質與區段合批。
- 遊戲邏輯照搬 three.js 版的同一份程式（城堡戰 `game.ts` 首頁也在用），不要另寫一份規則。

### 把一個單元搬過去

每一步的完成條件寫在後面。順序照小到大：morris → territory → monopoly → ultimate-password → draw（wheel、gacha、ichiban、ladder、dice）→ quest → rail-rush。

1. 讓 three.js 版在 dev 下掛 `window.__<unit>` 露出場景與動畫狀態（只露資料，不改行為）。→ 匯出腳本拿得到所有要動的物件。
2. 寫 `scripts/launcher/export-<unit>.mjs`（照 `export-cannon.mjs`，共用 `pack.mjs`／`field.mjs`）。→ 產出 `public/launcher/<unit>-*.bin` 與 `components/<unit>-lite/generated/scene.ts`。
3. 建 `components/<unit>-lite/`：`boot.ts`、`boot-entry.ts`、`warm.ts`、`worker.ts`（`runWorker`）、Canvas 元件，照 `cannon-lite`。動畫從 three.js 版逐段移植。跑 `node scripts/launcher/build-worker.mjs <unit>`（腳本要先加這個單元）。
4. 開 `-lite` 路由並排比較（`layout.tsx` 設 noindex，不進目錄）。→ 兩版截圖逐站比對：材質、頂點色、貼圖、陰影、每個動畫、點擊都一樣。
5. 同一份 e2e 用環境變數換路徑跑 lite（城堡戰是 `CANNON_PATH=/quiz/cannon-lite`），加「拿不到 OffscreenCanvas 時退回」的測試。→ 全綠。
6. `perf-first3d` 與 `perf-play` 跟 three.js 版輪流量。→ 3D 出現 < 0.5 秒、遊戲中主執行緒沒有長任務；繪製次數不多於 three.js 版（多了就找沒合批或沒剔除的）。
7. `docs/testing.md` 加或改這個單元的列，數字寫進 `docs/seo/history.md`，commit 到 dev（不 push）。
8. lite 版都達標後才換掉正式路由，那是另一個 commit。

### 坑

- OffscreenCanvas 的第一格要等主執行緒把它掛上畫面；拿到畫布先 clear 一格。站內換頁時預熱就先做一個沒放進頁面的畫布交給 worker，畫好再放進來。
- 站內換頁開 worker 會被主執行緒拖約 0.3 秒：滑上連結（pointerover／focusin／touchstart）就預熱（`warm.ts`）。
- 伺服器不壓 `application/octet-stream`：場景檔自己 gzip，worker 用 `DecompressionStream` 解。
- HTML 裡的 inline script 會被 CSS 擋；用 `<script async src fetchPriority="high">`，React 19 會搬進 `<head>`。
- 會裝進每一頁的元件不能 import worker 原始碼字串（`generated/worker-src.ts`），只在 lite 頁面那層傳進去。
- 上傳新形狀前 `bindVertexArray(null)`，不然索引緩衝會綁到上一個物件。
- `ImageBitmap` 的上下翻轉不吃 `UNPACK_FLIP_Y`，建 bitmap 時用 `imageOrientation: "flipY"`。
- 匯出要帶齊材質功能：頂點色、格紋草地、貼圖、renderOrder 漏了，只有截圖比對看得出來。
- 每格都在動的光源會讓陰影每格重畫，陰影 pass 的繪製次數跟主 pass 差不多；不動的東西用 `lazyShadow`。
- 記憶體省得不多（城堡戰整組行程 465 → 450 MB），主要賺在載入時間與主執行緒；不要拿記憶體當搬引擎的理由。
