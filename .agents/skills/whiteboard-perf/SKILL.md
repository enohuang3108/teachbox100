---
name: whiteboard-perf
description: 教學箱子頁面在學校電子白板上的效能 —— 載入目標、量法、three.js 單元頁已做的優化，把單元搬到自己的 WebGL 引擎（lib/gl、components/*-lite）的步驟與坑，以及從零做一個 3D 單元的步驟與範本。動載入速度、記憶體、字型、3D 載入或 worker，把一個單元搬到自己的引擎、或新做一個有 3D 的單元之前讀。
---

# 白板效能

學校電子白板 CPU、GPU 都弱。所有效能工作都以白板為準，同時**效能好的設備不能變差**（降畫質只在弱機觸發）。

## 目標與已定案的取捨

- 單元頁 3D 第一次出現 < 0.5 秒，教學單元 < 0.4 秒，首頁 < 0.3 秒（白板條件、直接開網址）。
- 3D 要真的畫，不做 3D 預渲染圖。靜態圖只在拿不到 OffscreenCanvas／WebGL2 或顯示卡被收走時才用，一般瀏覽器**不下載**（CSS 背景圖掛在 `html[data-*-still]` 底下）。
- 頁面不蓋轉場等 3D（筆刷 2026-12-22 整套拿掉）：走全站 0.2 秒淡入淡出。
- 樹、石頭、藤蔓等環境可以用 seed 在 worker 裡長，不必存進場景檔；同一個 seed 要跟 three.js 版長得一樣（`lib/gl/cannon-ivy.test.ts` 那種對照測試）。
- 設定卡不寫進 HTML。2026-12-30 在大富翁試過又改回：卡片早露面但不會早按得動，3D 從 0.35 變 0.97 秒（數字在 history.md）。有題庫的遊戲頁 LCP 因此是設定卡出現的時間（React 接手之後），擋掉大字型不會變快（試過，見 history.md）。
- 教學單元（時鐘、金錢、九九乘法、噪音計）全部用自己的引擎，做法跟其他單元不同：**場景程式只有一份**（`components/practice/scene.js` 加各單元的 `place.js`），正式網址在 worker 裡原封不動重跑，見下面「教學單元」。認識新臺幣是另外手寫的（`components/coin-intro-lite/`）。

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
7. 比載入順序（preload、fetchPriority、誰先抓）要經過 HTTP/2：`node scripts/perf-h2.mjs 3443 3198`，量測腳本加 `BASE=https://localhost:3443`。`next start` 只有 HTTP/1.1、同站 6 條連線，量到的方向可能跟正式站相反（拿掉字型 preload 在 HTTP/1.1 變慢、在 HTTP/2 快 0.3 秒）。自己寫的量測腳本要用 `--ignore-certificate-errors-spki-list` 信任那張憑證（照 `perf-first3d.mjs`）：只忽略憑證錯誤的話 Chrome 不快取任何回應，場景檔會被下載兩次。
8. 引擎說畫好了（`marks.drawn`）卻很晚才看到，把 marks、FP、longtask、錄影第一格放在同一次量；要知道某一格有沒有上畫面，把那次 clear 染成洋紅色再錄。

## three.js 單元頁的規則

- 模組最上層不放副作用（提早 `import()`、`new Image().src`、`new Howl`）：Next 預抓別頁時會執行那頁的模組。必要時加 `location.pathname` 判斷。
- 3D 頁等第一格畫出來才開 service worker、PostHog 與預抓。
- 自己的引擎什麼時候降畫質看 `lib/gl/pace.ts`（不順就試降、沒用或順久了就升回來）；每一階多少像素在 `lib/three-quality.ts`。
- three.js 版的畫質一律走 `lib/three-quality.ts`：記憶體 4 GB 以下或掉格才降畫布像素與陰影貼圖，陰影只在投影的東西動了才重畫。
- 每頁頂列都有的小元件不要 import motion：兩顆圖示就讓每個單元頁多載約 44 KB，彈簧用 `components/atoms/ani-icons/use-spring-rotate.ts`。
- 大套件延後到用的那一刻（SheetJS 只在匯入或下載範本時載）。
- 字型：單元頁用 `scripts/unit-fonts.py` 做的兩個小字型；介面字改了要重跑（首屏字有變先跑 `scripts/fonts/collect-first-view.mjs`），`e2e/unit-fonts.spec.ts` 會擋。3D 畫布寫字用 `lib/canvas-font.ts`，不要直接 `document.fonts.load` 完整字型（會抓整片）。
- 第一屏以下的區塊加 `content-visibility: auto`，首屏排版才不會卡住第一次上畫面。

## 自己的引擎

three.js 單元頁卡在「下載 three.js＋現場組場景」，白板上約 1.4 秒。自己的引擎把這段換成：

引擎程式與啟動程式（約 4 KB）都寫在 HTML 裡、排在畫布後面（`InlineBoot.tsx`），不等 CSS 與 React → 啟動程式抓場景檔進快取，同時開一個幾行字的小 worker（`first-frame.ts`）先清一格送出 → 清完才換引擎程式接手、自己讀場景檔 → OffscreenCanvas 上照畫面大小順序收一份畫一份。

- `lib/gl/`：共用的 renderer（toon／flat／instanced、Lambert、rim、陰影、相機與光源的視錐剔除）、Node 場景樹（API 照 three.js）、`shell.ts`（主執行緒：啟動、預熱、收掉）、`worker-shell.ts`（worker 骨架：出錯回報、`?slow=N`、第一格時間）。單元只寫自己的場景與動畫。
- 單元的網址只登記在 `lib/gl/lite-units.json`：打包、匯出、預熱、頁面外框、e2e 都讀它，`lib/gl/lite-units.test.ts` 檢查登記與檔案齊全。
- 場景檔由 three.js 版**匯出**，不是重畫一份：`scripts/launcher/export-*.mjs` 在瀏覽器裡跑 three.js 版、把場景攤平。平面著色的形狀不存法線、頂點共用，meshopt＋gzip（`pack.mjs`），靜態物件按材質與區段合批。
- 遊戲邏輯照搬 three.js 版的同一份程式（城堡戰 `game.ts` 首頁也在用），不要另寫一份規則。

### 從零做一個新單元

沒有 three.js 版要搬時，不用先寫 three.js 再轉：照 [new-unit/GUIDE.md](new-unit/GUIDE.md)，範本在 `new-unit/template/`。

### 把一個單元搬過去

通用的部分都寫好了，單元只寫自己的動畫：

- worker：`lib/gl/stage.ts`（收場景檔、每格順序、到齊前排隊、畫質）、`tween.ts`（補間）、`orbit.ts`（繞焦點的鏡頭、扣掉被 UI 蓋住的邊）、`math.ts` 的 `screenRect`（3D 物件投影成按鈕的框）。
- 頁面：`lib/gl/lite-unit.ts` 的 `defineLiteUnit`、`LiteCanvas.tsx`（畫布；props 的 `bootSrc`、`workerSrc` 來自 `generated/worker-src.ts`）、`use-lite-engine.ts`（接上 worker、resize、離開收掉）。
- 城堡戰與首頁早於這套，只共用頁面側與 `viewport.ts`；它們的鏡頭與場景格式不同，不要硬併。

`components/morris-lite/` 是最小的完整範例。好幾頁共用一個 worker、一張畫布的照 `components/draw-lite/`（每台機器一個檔、`lite-units.json` 的 `also`）；每局重蓋形狀、玻璃、變形、拿在鏡頭前的東西也看它。形狀全部用程式做、沒有匯出場景檔的單元照 `components/rail-rush-lite/`（`lib/gl/shapes.ts`，`lite-units.json` 標 `"scene": false`）；兩版的位置、顏色、shader 要一樣又不想匯出時，照 `components/coin-intro/{layout,look,plate}.ts`：抽成不引入 three.js 的檔案給兩版一起用；幾百個按鈕跟著 3D 位置走的照 `components/ultimate-password-lite/`；3D 上要寫字、貼圖片的照 `components/monopoly-lite/`（`lib/gl/canvas-text.ts` 在 worker 載字型與圖片、`renderer.setTexture`）；有角色、特效、長運鏡的照 `components/quest-lite/`（`lib/gl/curve.ts` 對照過 three.js 的 CatmullRomCurve3）。

1. three.js 引擎在開發模式掛 `window.__<unit>.exportable`（格式寫在 `scene-export.mjs` 開頭）：`dyn` 列出會動的物件與 role，`skip` 列出執行時才有的（示範棋、特效；用 getter，匯出當下才取），`mats` 列出之後會換上的材質，`extra` 放 worker 要的常數。→ 只露資料，不改行為。
2. 在 `lib/gl/lite-units.json` 加一列（`path` 自己引擎的網址、`three` 原網址、`export.global`），先放好 `generated/{scene,boot,worker-src}.ts` 的空殼（少一個整站都編不過），dev server 開著跑 `node scripts/launcher/export-unit.mjs <unit> <port>`。→ 產出 `public/launcher/<unit>.bin` 與 `components/<unit>-lite/generated/scene.ts`；看輸出的三角形數，跟 three.js 版場景對得上。
3. 建 `components/<unit>-lite/`：`unit.ts`、`worker.ts`、元件，照 `morris-lite`；`lib/gl/lite-units.ts` 接上預熱。大小會隨設定變的場景不能整座匯出，照領地戰做：位置公式抽到兩版共用的 `components/<unit>/layout.ts`，匯出零件（地面從兩種大小量出每個頂點跟著移多少，`parts.js`），worker 用 `lib/gl/stretch.ts` 換大小、用同一個 seed 擺樹石。第一格要知道的設定（格數）由 `unit.ts` 的 `init` 從 localStorage 讀，不等 React。規則與回合狀態留在主執行緒，worker 只負責畫。動畫從 three.js 版逐段移植。跑 `node scripts/launcher/build-worker.mjs <unit>`。
4. 頁面主體搬成 `components/<unit>/<Unit>Page.tsx`，收 `Scene` 與 `canvas`；比對期間用 `app/<path>-lite/page.tsx` 傳自己引擎的進去（`layout.tsx` 設 noindex），自己引擎的程式才不會打包進原本的頁面。→ `pnpm build` 的路由表裡原頁面大小沒變。
5. 兩版截圖逐狀態比對：設定頁、遊戲中每種動畫、提示、勝利畫面、點擊位置（按鈕加 outline 截圖）。用 `scripts/launcher/compare.mjs`（假時鐘，兩版停在同一毫秒；檔頭有場景檔範例）拍、`compare.py` 左右拼圖加像素差，場景檔放暫存目錄。拼圖要自己打開看。差異是 0 也要看，兩邊都空白一樣是 0。→ 一樣。
6. 同一份 e2e 改網址跑 lite（登記在 `lite-units.json` 的網址不會關 WebGL）；本機加 `E2E_GPU=1` 用真的顯示卡，時間約剩一半，`--workers=3` 一次跑完；斷言 `window.__engines.<unit>.drawn`，平面備援有自己的標記，量 3D 物件位置等鏡頭停下；另加一個拿不到 OffscreenCanvas 時退回的測試。→ 全綠，而且測到的是 3D 那條路。
7. `perf-first3d` 跟 three.js 版輪流量；不到 0.5 秒就用 `performance` 的 paint、longtask 與引擎的 marks 拆時間。→ 3D 出現 < 0.5 秒，或寫清楚卡在哪一段。
8. `docs/testing.md` 加這個單元的列，數字寫進 `docs/seo/history.md`，commit 到 dev（不 push）。
9. 換掉正式路由（`/quiz/morris` 是範例）。條件：用 `compare.mjs` 重拍一次一致、e2e 全綠、速度有量。
   - 頁面主體的 3D 一律從 props 傳進來（`Scene`、`canvas`），主體與舞台不能 import three.js 版；three.js 版登記到 `app/three/[...path]/page.dev.tsx`（`*.dev.tsx` 只在開發時存在），匯出與比對都從 `/three/<unit>` 跑。
   - `lite-units.json`：`path` 改正式網址、`three` 改 `/three/<unit>`；正式 `page.tsx` 傳自己引擎的元件，刪 `-lite` 路由。grep 剩下的 `-lite"` 網址（提早載入的 `location.pathname ===` 判斷寫錯不會紅，只會變慢）。
   - 每個單元的啟動程式都內嵌整份 json：`lite-units.json` 裡每個單元都要重跑 `build-worker.mjs`。
   - `lite-units.json` 的 `also`（好幾頁共用一個引擎）與 `unit.ts` 裡的網址常數（`DRAW_BASE`）一起改。
   - `-lite` 路由資料夾裡的 `unit.test.ts` 先搬到正式路由再刪：vitest 少跑幾個檔不會紅，刪完比對測試數量。
   - 正式 `page.tsx` 要匯出 `metadata` 時不能傳元件當 props：包一層 client 元件（`components/draw-lite/LiteHub.tsx`）。
   - e2e：單元自己的 spec 用 `openScene`（3D），其他 spec 的 `openSetup` 走平面版；`e2e/lite-units.spec.ts` 自動檢查引擎有畫、沒有下載 three.js；`.factory/test` 補 `components/<unit>-lite/*`。
   - 平面版留給拿不到 OffscreenCanvas／WebGL2 的瀏覽器。這些瀏覽器會從 3D 降成平面版：門檻約是 Chrome 80、Firefox 113、Safari 17。站上的版本查 Sentry：dataset `spans`、query `span.op:pageload environment:vercel-production has:browser`、fields `browser` 與 `count()`（`browser.version` 是空的，Umami 沒有版本）。2026-12-22 查過 90 天：最舊是 Chrome 117、Safari 18.5，沒有低於門檻的；iOS app 內建瀏覽器沒帶版本，約 1%。

### 坑

- 重新匯出後 `.bin` 有變不一定是形狀變：會動的東西存的是匯出當下的姿勢。解開比 JSON，只有 `p`、`r` 不同就留原本那份。
- 開 worker（連第一行都還沒跑）與在 worker 裡 `getContext("webgl2")` 都要主執行緒空一下。第一次排版（白板條件約 0.11 秒）搶先的話兩件事都要等它，3D 晚約 0.08 秒。直接開網址時 `shell.ts` 的 `holdPage` 先收著頁面內容、等畫布好了再排版（最多 80 毫秒）。提早開 worker（放 `<head>`、放引擎程式前面）沒用，`getContext` 一樣卡在排版後面；字型寫進 CSS 會更慢。
- 收頁面要啟動程式跑得到才算數：引擎程式還在下載時，瀏覽器大約一半的機會先排版、畫一次，啟動程式從 0.09 秒延到 0.18 秒，3D 晚 0.1 秒。`InlineBoot` 在引擎程式前面先收最多 50 毫秒。量到的數字分成差 0.1 秒的兩群時，先看 `<單元>:boot` 這個 mark 是不是也分兩群。
- 改第一次上畫面的時機，要連 4 Mbps 的 first-contentful-paint 一起量：沒有上限的擋法（`<link rel="expect" blocking="render">`）在 20 Mbps 看不出問題，4 Mbps 時文字晚 0.5 秒以上。
- layout 用到的 client 元件，若套件的同一個模組別頁也用，打包可能把它記在別頁那包底下，每一頁都先下載那一頁的程式。包一層只給 layout 用的檔案（`components/atoms/PageTransitions.tsx`）；檢查法：HTML 裡的 `app/…/page-*.js` 應該只有自己那一頁（`e2e/lite-units.spec.ts`）。
- OffscreenCanvas 的第一格要主執行緒掛上才看得到，之後的每一格不用。React 主程式一開跑就是 0.3 秒的長任務，第一格要趕在它前面：先設真正的大小、clear、讓那一格送出去，**下一段**才編 shader。大小由 `canvasPixels` 一個公式算；之後再設 `width`／`height`（就算一樣大）會清空、要重掛。
- 串流不要從主執行緒轉交 worker：每一段資料都經過主執行緒，被長任務卡住 0.4 秒。兩邊各 fetch 同一個帶 hash 的網址，靠快取。
- 首頁的連結（logo）每一頁都有，滑過就會預熱：首頁的 worker 畫好一格就停，收到版面（真的進到首頁）才繼續。會一直動的單元要被常駐的連結指到時，也要這樣停。
- 太慢就放棄 3D 的判斷（`lib/gl/slow-watch.ts`，首頁在用）在沒有顯示卡的 e2e 一定會觸發：要看 3D 的測試先呼叫 `keepScene`（`e2e/without-webgl.ts`）。
- 場景檔一到齊才畫的單元，先看檔案裡誰在前面：城堡戰前半是地形、後半是城堡，只改讀法（`components/cannon-lite/scene.ts` 的 `streamCannon`）就先看得到島，不用重新匯出。
- 站內換頁時預熱就先做一個沒放進頁面的畫布交給 worker，畫好再放進來。
- 站內換頁開 worker 會被主執行緒拖約 0.3 秒：滑上連結（pointerover／focusin／touchstart）就預熱（`lib/gl/lite-units.ts` 的 `warmAll`）。
- 伺服器不壓 `application/octet-stream`：場景檔自己 gzip，worker 用 `DecompressionStream` 解。
- HTML 裡一般的 inline script 會被前面還沒到的 CSS 擋；`<script type="module" async>` 不會。
- 小 worker 一定要「收到畫布、清完一格」才交接給引擎：引擎程式在 HTML 裡一瞬間就到，先交接的話領地戰、全線通車從 0.36 秒退到 0.7 秒。看 `first-frame.ts` 的 `seen`、`busy`。
- 3D 出現時間分成兩堆（0.3 與 0.7 秒）就是第一格沒趕上 React 的長任務。中位數會騙人：每一次的數字都要看，再把 worker 的時間點、長任務、錄影的每一格排在一起。
- 載入中讀 `innerWidth`、`innerHeight` 會逼瀏覽器先排版（白板 45 毫秒），`unit.ts` 算版面用 `lib/gl/early.ts` 的 `screenSize()`。
- CSS 也寫在 HTML 裡（`next.config.js` 的 `inlineCss`，只在 production 生效）：首頁 3D 0.33 → 0.24 秒、圈叉搶答 0.32 → 0.19 秒，而且每次都穩。升級 Next.js 後先確認它還有效。Next 會把同一份 CSS 在 React 資料裡再放兩份，`scripts/dedupe-inline-css.mjs` 在 `pnpm build` 後拿掉；直接跑 `next build` 不會處理，量到的下載量偏大。
- 擋第一次上畫面的 CSS 與 preload 字型越小越好：完整字型的 118 段 `@font-face`（38 KB）等頁面穩定才載（`lib/full-font.ts`，用 `FontFace` 加：中途多一份樣式檔會把載好的字型全部重設，字會閃、注音重抓），首頁 preload 的字型只放捲動前看得到的字（`hero.woff2`）。
- 會裝進每一頁的元件不能 import worker 原始碼字串（`generated/worker-src.ts`），只在 lite 頁面那層傳進去。
- 上傳新形狀前 `bindVertexArray(null)`，不然索引緩衝會綁到上一個物件。
- `ImageBitmap` 的上下翻轉不吃 `UNPACK_FLIP_Y`，建 bitmap 時用 `imageOrientation: "flipY"`。
- 網址判斷不要用 `startsWith("/quiz/<unit>")`：`/quiz/<unit>-lite` 也會中，把 three.js 一起載進來。
- 材質要乘底色（同一份頂點色畫兩隊）用 `BasicMat.tint`，不要複製形狀。
- 疊加發光用 `blend: "add"`；three.js 版的 `ShaderMaterial` 搬成 `CustomMat`（renderer.ts，shader 用 `shaders.ts` 的 `DECODE` 開頭），用 `warmCustom` 先編。
- 補間的迴圈不要用 `some()` 判斷「還有沒有在動」：第一個為真就停，其他物件那格沒更新。
- 沒開 `E2E_GPU=1` 時 lite 的 e2e 加 `--workers=1`：軟體 GL 只有約 15 fps，兩個同時跑會逾時。
- 匯出要帶齊材質功能：頂點色、格紋草地、貼圖、renderOrder 漏了，只有截圖比對看得出來。
- 每格都在動的光源會讓陰影每格重畫，陰影 pass 的繪製次數跟主 pass 差不多；不動的東西用 `lazyShadow`。
- 物件幾十個以上的單元開 `batch`（`lib/gl/batch.ts`）：toon 物件的參數放進浮點貼圖、一次畫完，會動的也算，單元不用自己合併。改 toon 的 shader 或材質欄位要一起改 `writeRow` 與 `shaders.ts` 的 `BATCH`、`PLAIN`。重複擺放 8 份以上的預設不拆開，拆了顯示卡反而慢；總頂點 6000 以內的可以標 `crowd: true` 拆開，頂點很多、材質全同的（人與羊）標 `crowd: "alike"` 並給 `bounds`。改完要量顯示卡時間、worker 時間與開場最久的一格，繪製次數少了不等於變快（`docs/seo/history.md` 首頁捲動那節）。開了的：首頁、城堡戰、勇者大冒險、教學單元與計分板。
- 比較繪製成本不要只看繪製次數：用 CDP 的 `SystemInfo.getProcessInfo` 量 GPU 程序的 CPU、`EXT_disjoint_timer_query_webgl2` 量顯示卡（Chrome 要加 `--enable-privileged-webgl-extension`），兩個都要看。
- 一直有東西在動、陰影每格或每幾格就要更新的單元開 `bakeShadow`（`runStage` 的選項；教學單元的 `practice-lite/world.ts` 已經全部開）：引擎自己比對誰動了，沒動的影子存成底圖，只補會動的（`lib/gl/shadow-bake.ts`），畫面一樣。不要改成單元自己標記：大富翁漏標過轉向鏡頭的棋子，影子就停在舊角度。開了的：首頁、大富翁、勇者大冒險、教學單元與計分板；圈叉搶答、抽籤還沒。
- 重複擺放（`instances`）只在矩陣真的變了才設 `dirty`：會投影子的一標記，整張陰影圖那一格就重畫，就算它不在畫面上、數值也沒變。首頁的扭蛋因此讓繪製次數多了四成。用 `stats` 訊息的 `shadowAvg` 檢查：畫面停著時要遠小於 `drawsAvg - shadowAvg`。拿掉這種標記時，靠它順便更新影子的東西（慢慢飄的、轉的）要自己有重畫條件。
- 場景有多套配色時形狀只存一份：每一套各蓋一次、照物件順序把材質對起來，檔頭多一張顏色表（`scripts/launcher/home-themes.mjs` 匯出，`components/home-lite/palette.ts` 換色）。首頁六套只多 4 KB。蓋場景時照材質合併的，兩個東西在某一套剛好同色就會被併掉、每套批次不一樣，要給它們各自的材質（`look.js` 的 `tag`）。
- 同形同材質、各自會動的節點用 `lib/gl/pool.ts` 的 `poolDraws` 合成一次繪製，動畫程式不用改；執行時會換材質、換形狀的不要放進去。
- `font-display: block` 的字型不要 preload：preload 時第一格明顯晚畫，worker 早就畫好也看不到（單元頁首屏字型拿掉 preload，3D 出現 0.73 → 0.39 秒，數字在 `docs/seo/history.md`；字型 0.4 秒就到、FP 卻在 0.72 秒，機制未確認）。
- 匯出時 three.js 版場景裡剛好擺著的東西（設定頁的示範棋）會被當成不會動的烘進去：列進 `skip`。
- worker 收盤面訊息要照順序：場景檔最後一份到的當下就補做排隊中的訊息，不要等 init 的 await 回來（中間會先收到新的）。
- `useInsets` 還沒量到時給 `UNMEASURED`（四個 0 是「不知道」），`useLiteEngine` 看到就不送；照送的話 React 接手時鏡頭會跳到正中央再跳回來。insets 要原封不動往下傳，展開成新物件就認不出來。
- 手機的設定頁把舞台藏起來，worker 還是照算鏡頭：露出來時 `stage.settling` 有 0.4 秒是 true，鏡頭要直接就位（`e2e/morris.spec.ts` 的手機測試）。
- worker 每格傳回幾百個 DOM 位置：主執行緒合併成一格擺一次，大小與字級寫在外框的 CSS 變數，每個按鈕只改 `transform`（324 個洞從 10 fps 到 52 fps）。
- 沒寫 `colorspace_fragment` 的 `ShaderMaterial` 不轉 sRGB，搬成 `CustomMat` 也不要轉；數量會變的形狀先留固定數量（索引不會更新）；匯出器不匯出 blending，在 worker 設。
- Lambert 不會自己設 `aColor`：整個場景沒有 toon 材質時要先設成白。有顏色的太陽、補光與霧用 `renderer.setScenic`。
- `CustomMat` 的 uniform 陣列要一格一格給（`"uLight[0]"`、`"uLight[1]"`…）：整個陣列傳進去，長度 2–4 當成向量、其他當成矩陣。
- 直橫轉向在 worker 裡重擺就好，不要重掛畫布：畫布交出去之後不能再交一次。
- vitest 只收 `lib/`、`app/` 的測試，放在 `components/` 會靜靜地不跑。
- 同一個平面上的幾片半透明（朝鏡頭的光暈、特效）：three.js 照投影深度排、`lib/gl` 照距離排，前後會對調；用 `order` 照建立順序寫死。
- 畫布掛在遊戲元件外面時，沒有 3D 的狀態（例如結算畫面重新整理）要自己藏畫布，回來時重新開始。
- 靜止時不重畫的單元用 `stage.busy`；從藏著變成看得見、貼圖晚到都要標成要重畫。
- 預熱（滑到連結）時不要抓大檔案：會跟換頁的 JS 搶頻寬。init 帶 `warm: true` 就等元件接手的訊息再抓圖（`monopoly-lite/worker.ts` 的 `picture`）。
- 站內換頁慢、但一換過來 3D 就完整：慢的是頁面不是引擎。用 CDP `Profiler` 看長任務、用請求時間看頁面 JS 被誰擠掉。
- 記憶體省得不多（城堡戰整組行程 465 → 450 MB），主要賺在載入時間與主執行緒；不要拿記憶體當搬引擎的理由。
- 引擎早就畫好、畫面卻晚出現：先存錄影的每一格來看（`DEBUG=<目錄>`），多半是頁面蓋著（轉場、等 `data-drawn` 的淡入），不是引擎慢。lite 的頁面都不放。
- 先寫深度再畫半透明玻璃：兩支 vertex shader 的 `gl_Position` 算式一樣還不夠，兩邊都要宣告 `invariant gl_Position`，不然玻璃有破點、白邊斷線。
- 固定種子只給比對用。使用者會看到的隨機（扭蛋的球）每次開頁要不同：種子從 `performance.timeOrigin` 來，`compare.mjs` 會把它釘住。
- `expect.poll` 第一次是立刻量：等 3D 停穩的 helper 要從「一定不相等」的值開始比。測試點 3D 物件時，桌機的高度比例在手機上可能剛好落在空隙，多點幾個高度。
- 拿不到 WebGL 的測試要連 `transferControlToOffscreen` 一起拿掉（`e2e/without-webgl.ts` 的 `withoutScene`）：只把主執行緒的 `getContext` 換成 null，worker 照樣畫得出來。
- 主執行緒畫字再 `createImageBitmap` 傳給 worker，一張約 5 毫秒（白板約 20 毫秒）。換頁的 effect 裡一次畫十幾張會把新頁面擋住 0.24 秒：`texture-feed.ts` 等這一格上了畫面才一張張畫，字型已經在就不畫第二次（抽籤分類頁站內換頁 0.48 → 0.23 秒）。

## 教學單元（時鐘、金錢五頁、九九乘法、噪音計）

場景用 three.js 的寫法寫一次，兩邊跑同一份：開發用的 `/three/<單元>` 用真的 three.js，正式網址在 worker 裡把 `three` 換成 `lib/gl/three-lite`（`scripts/launcher/practice/alias.mjs`）。替身只算位置與矩陣，形狀不做頂點，只記「怎麼做的」指紋；頂點是打包時用真的 three.js 做好放進 `public/launcher/<單元>.bin`，worker 照指紋找。

改了場景（`place.js`、`scene.js`、首頁共用的樹石人羊）就重跑：

```
node scripts/launcher/export-practice.mjs <單元> && node scripts/launcher/build-worker.mjs <單元>
```

共用動物（`components/home/islands/animals/`）：

- 在 `place.js` 用 `F.animal("fox", [x, y, z], turn, { size: 1, to: [x2, y2, z2] })`。省略 `to` 就留在原地。直接用 `folk(K, land)` 時，`to` 傳 `THREE.Vector3`，擺完呼叫 `F.build()`。
- practice-lite 的 worker 從 `@/components/home/islands/animals/packs` 引入 `createAnimalPacks`，用 `runPractice(place, opening, createAnimalPacks())`，場景到齊後按需下載。自行排出場順序時可先用 `packs.ready(kind)` 預抓。
- 改造型先跑 `node scripts/launcher/export-animals.mjs`，再照上面的指令重匯、重包有用到的單元。首頁 home-lite 把動物直接包進場景，照常跑 `export-home.mjs <port>` 和 `build-worker.mjs home`。

匯出時會用替身把每個狀態重跑一遍，跟 three.js 逐件比對，不一樣就停下來說是哪一件。規則：

- 自己算頂點的形狀包在 `made(名字, 參數, 做法)`（`lib/gl/made.js`）：參數要包含所有會影響形狀的東西。
- 新的狀態會長出新形狀，就加進 `scripts/launcher/practice/units.js` 的 `tour`；漏了 worker 會在 console 報「場景檔少了 N 種形狀」。
- 3D 裡的字用 `paintText` 畫，字要在 `components/practice-lite/canvas-font.ts` 的 `SCENE_TEXT`；加字後跑 `uv run scripts/practice-font.py`，再重包八個單元。
- 頁面一打開的狀態寫在各單元的 `opening.ts`，頁面的預設值也從那裡拿。引擎在 React 接上之前先照它擺，兩邊不一樣畫面會跳一下（`app/practice-openings.test.ts`）。
- 場景檔照「開場在畫面上佔的面積 ÷ 三角形數」排，主角先到。裝飾別做太密：野餐籃的編條曾經佔檔案四成，把後面的東西都擋住。
- 每一格都在變的東西（麥克風音量、拖曳中的商品）不走 state，用 `handle.call("方法", …)`。
