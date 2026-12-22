---
name: unit-page
description: TeachBox100 單元頁的組裝規則 —— 註冊點順序、頁面骨架、breadcrumb、設定→開始、分享連結、頂列鈕、全螢幕、store，以及使用者看得到的產品約定。新增一個教材頁或分類頁、改任何單元頁的結構之前讀。Read before adding or restructuring any unit or hub page in this repo.
---

# 單元頁

**視覺 token 在 `design-system`，測試矩陣在 `docs/testing.md`。這份只講一個單元由哪些零件組成、以及它欠使用者什麼。**

## 新增一個單元

順序固定，每一步都有東西依賴前一步：

1. **`app/pages.config.ts`** 的 `pagesConfig` 加 key：`path` / `imageSrc` / `blurDataURL` / `title` / `description` / `intro` / `guide?`。屬於某個分類就再加進 `hubs[x].children`。
   這是所有東西的源頭 —— 首頁目錄卡片的文字與圖、sitemap、llms.txt、OG 圖全部讀它。
   再到 **`app/home.config.ts`** 把 key 放進首頁三個分類之一、挑一個卡片底色；漏了 `lib/home-config.test.ts` 會紅。
2. **`lib/seo-content.ts`** 的 `pageSeo[key]`：`title` / `teaches` / `description` / `faq`（＋ `curriculum?` / `steps?`）。
   漏了 `buildMetadata` 直接 throw，而且 `app/llms.txt/route.ts` 對每個 key 無條件取 `seo.faq`，整條 route 500。
3. **`app/<route>/layout.tsx`**：`export const metadata = buildMetadata("<key>")`。
   page 是 `"use client"`，不能自己 export metadata，這層一定要有。
4. **`app/<route>/opengraph-image.tsx`**：三行樣板，所有路由一模一樣，照抄改 `pageKey`。
5. **封面圖** `public/images/covers/warm/<key>.webp`；說明區插圖放 `covers/cutout/` 同名檔，`lib/unit-illustration.ts` 會自動換路徑。`lib/pages-config.test.ts` 用 `existsSync` 檢查檔案真的在。
6. **`docs/testing.md`** 加一列：CI 保護的行為、需要真機驗收的部分。

sitemap 與 llms.txt 自動展開 `pages` 與 `hubs`，不必改。`app/sitemap.ts` 的 `LAST_MODIFIED` 是手動日期常數，內容真的變了才動它。

## 骨架

| 頁型 | 用什麼 | 實例 |
|---|---|---|
| 一題一題練的教材 | `GamePageTemplate` ＋ `PracticeStage` ＋ 自己的 `place.js`（見「練習單元」） | 時鐘、金錢五頁 |
| 有 3D 場景的遊戲 | `PageTemplate` 的 `setup`（見「設定頁就是單元頁」） | 城堡戰、鋪軌大作戰、打怪闖關、領地戰、圈叉搶答；翻翻配對、終極密碼同一套但場景是 DOM（`components/memory/MemoryStage.tsx`、`components/ultimate-password/PasswordScene.tsx`） |
| 自訂操作的教材 | `PageTemplate` ＋ 自拼 `TooltipProvider` | 轉盤、扭蛋機、一番賞、九九乘法、計時器、噪音計 |

`GamePageTemplate` 給沒有一局、不計時的練習用；要計分、計時或存局面的，照領地戰自己組。
| 分類頁 hub | 兩者都不用，手寫版型 | `app/draw/page.tsx`、`app/coin/page.tsx` |

`PageTemplate` 的順序：三段 JSON-LD → `PageTitleBar` → `#game-stage`（帶 `data-unit={key}`）→ `data-stage-inner` → children → `UnitSeoSection`。傳了 `landing` 時換成下面「介紹頁」的順序。

**`UnitSeoSection` 必須出現在 SSR 的 HTML 裡。** 遊戲本體多半在 client 才畫得出來，搜尋引擎與 AI 爬蟲只讀得到這一段文字 —— 它不能包進 `next/dynamic({ ssr: false })` 或 hydrate 之後才出現的分支。設定頁就是單元頁的單元放在頂列「?」裡。

## 零件

### breadcrumb

`PageTitleBar` 畫。資料一律來自 `getBreadcrumbTrail`，跟 `BreadcrumbList` schema 同源 —— Google 要求畫面文字與結構化資料一致。

最後一節預設是 `<h1>`。分類頁內文已經有大標，傳 `asHeading={false}`，把 h1 留給內文那個。

路徑寫進 `pages.config` 之後 `AppChrome` 會自動讓位（`BARE_PATHS`）；沒寫進去就會有兩顆 logo。

### 介紹頁（landing）

先讓老師看懂這是什麼、再進工具的頁面用。`PageTemplate` 傳 `landing={{ startLabel, onStart? }}`：

- 進頁面只渲染 `UnitHero` ＋ `UnitSeoSection withIntro={false}`；頂列鈕先不給。按下開始鈕才換成 `#game-stage`，內容頁不再掛 SEO 區塊。
- `UnitHero` 大標取 `pages.config` 的 `headline ?? description`，說明放 `pages.config` 的 `intro` 全文（不截斷，所以要短而吸引人，操作細節寫進 FAQ）。`description` 還餵首頁卡片與 schema，要短標題就加 `headline`，不改 `description`。
- `onStart` 讓介紹頁那顆鈕直接做第一個動作（噪音計的「噓」直接開麥克風），不必進來再按一次。
- 狀態不記住：每次進頁面都從介紹頁開始。

實例：計時器、噪音計。

要先設定才能開始的頁，`landing.entered` 交給頁面控制：`onStart` 打開設定 Dialog，設定裡按開始才 `setEntered(true)`。Dialog 要放在 `PageTemplate` **外面** —— 介紹頁階段 children 不渲染。實例：計分板（`app/scoreboard/page.tsx`）。

### 設定頁就是單元頁（setup）

2026-12-08 定案，城堡戰、鋪軌大作戰、大富翁、抽籤五種、打怪闖關、領地戰、圈叉搶答、翻翻配對、終極密碼已改，其他單元還是介紹頁。`PageTemplate` 傳 `setup={{ open, started, panel, onClose }}`（不傳 `landing`），照 `app/rail-rush/page.tsx` 組：

- 場景一直都在，設定卡浮在右邊；按開始卡片退場、鏡頭接進遊戲。沒有介紹頁、不能捲；說明與 FAQ 由 `UnitHelp` 收進頂列「?」，文字仍在 SSR 的 HTML 裡。
- 舞台高度自己給（桌機 `h-svh`、手機扣頂列 5rem），頂列浮在上面。設定頁的鏡頭避開設定卡與標題：用 `useInsets` 量一塊讓位的框，右邊讓 `--setup-w`。手機還沒開始時場景 `max-md:hidden`。
- 面板用 `StepSetup` 的 `tabs`，開始鈕一直都在。
- 一局開始時把題庫與規則存成 `round`，設定卡改的是 store。遊戲中打開設定就暫停：內容跟 `round` 一樣給「繼續」，不一樣給「重新開始」與「不改了，繼續」（把 store 改回 `round`）。輔助、隊名、音效不放進 `round`。
- 大富翁的棋盤在首頁那座 3D 島上（`components/monopoly/island.js`），玩家資訊與骰子是疊在棋盤中央的 DOM；開始後鏡頭在正上方往下看、不傾斜（使用者 2026-12-19 定案），棋子躺平成圓牌；設定頁的繞島運鏡維持傾斜；畫不出 3D 就用平面棋盤 `Board`＋`BoardCamera`。改格子、房子、棋子的呈現兩邊都要改；局面存在 store，重整接著玩，`started` 看 store 有沒有局。
- 運鏡一路等速、只變遠近與位置，不停頓也不切鏡頭；減少動態時停在全景。
- 遊玩頁沒有頂列：`setup` 傳 `play`（`components/molecules/PlayBar.tsx`），開始後換成浮在場景上的圓鈕。順序每個單元都一樣，左上：離開；右邊直排：全螢幕、說明、聲音、設定、重新、暫停。離開與重新的確認、暫停畫面都在 `PlayBar` 裡，頁面只給 `usePause()` 與要做的事；有計時的遊戲在 `setupOpen || pause.frozen` 時停住。場景上下鋪滿，左右各避開一顆鈕（手機 3.25rem、桌機 4rem）。有結算的遊戲傳 `onFinish`，離開的確認視窗會多「直接結算」；有自己音量面板的傳 `audio`；整局的倒數或目標傳 `status`，固定在左上離開的右邊；內容吃寬的單元傳 `phoneRow`，手機改成上面一排。翻牌配對、大富翁、領地戰已改，其他單元輪到時再改，改完就不用再傳 `actions`。
- 答題一律用 `components/organisms/TeamQuestionCard.tsx`（`TeamQuestionCard`＋`TeamQuestion`），不另做答題框。全班或輪流答的單元只有一個框，放在畫面中下、桌機寬 60cqw（`components/monopoly/QuestionDialog.tsx`、`components/rail-rush/QuizCard.tsx`）；兩隊搶答的單元左右各一個框貼在畫面下緣（`components/cannon/CannonStage.tsx`、`components/territory/TerritoryStage.tsx`）；不分紅藍隊的傳 `color`，先看題再給選項的傳 `hideOptions`，要老師按了才繼續的傳 `next`。
- 換頁轉場：有 3D 要等的單元放 `Wipe` 並列進 `WIPE_PAGES`，進出都是筆刷；沒有 3D 的不放，走全站 0.2 秒淡入淡出。
- 加進 `e2e/open-setup.ts` 的 `SETUP_PAGES`。

### 練習單元：首頁世界裡的一個地方

時鐘、金錢、九九乘法、噪音計的場景都是首頁那個 3D 世界的一角（2026-12-22 定案；平面插畫做過一版，被嫌醜）。台地、溪、鐵軌、混合林、羊與小人、季節配色共用，單元只寫自己的主角。範例是時鐘：`components/clock/{place.js,ClockWorld.tsx}`、`app/clock/current-time/page.tsx`。

- `components/practice/engine.js`：渲染、影子、鏡頭讓位、畫質、地景。單元不改它。
- `components/<單元>/place.js`：匯出 `xxxPlace(ctx)`。ctx 給 `K`（套了季節配色的零件，做建築與佈景）、`P`（原色零件，做商品）、`g`（主角的群組，原點、正面 +z）、`F`（羊、人、鴨）、`theme`、`picture(texture)`（貼圖片又會吃影子）、`still`、`redraw`。回傳 `shots`（`setup`、`play`、自己的）、`moving`（會動、不能併的物件）、`set(state)`、`tick(t, dt)`（還在動回 true）、`cheer()`、`spots()`（點得到的東西的 Box3）、`land`（`false` 不要共用地景，或 `{ flip, rail }`）。
- 大小：人 3.2 高、樹 4–6 高，主角留在 x ±12、z −8..12。明暗分界固定在世界座標，同一個 place 各鏡頭的方位差不超過 40 度。
- 設定頁的鏡頭給 `sway` 慢慢擺，羊和人一直在動；練習時畫面靜止，答對才一起歡呼。
- 讀數要準的教具（鐘面）練習時正對鏡頭；攤平的東西（錢）俯角要高，認得出面額。
- `PracticeStage` 的 children 是同一題的 DOM 版：平常透明，給讀螢幕器與 e2e；拿不到 WebGL 時自動換它上場。
- 場景元件一律 `next/dynamic`（`ssr: false`）。這套還是 three.js，外觀定案後照 whiteboard-perf 搬到自己的引擎。

練習的規則：沒有「重新」與「暫停」，換一題在題目框右上角；答錯不揭曉、留在同一題；聲音開關這幾頁共用（`practiceSound`）；答對、答錯的紙膠帶貼在題目框上，場景要看得到。

完成條件：設定頁與練習各拍冬天、秋天（localStorage `home-theme`）、手機，跟首頁並排看起來是同一個網站；題目框沒有蓋到教具。

### 設定 → 開始

需要老師先備料的頁才有。頁面端固定這四行：

```tsx
const [hydrated, setHydrated] = useState(false);
useEffect(() => setHydrated(true), []);
const [mode, setMode] = useState<"setup" | "play">("setup");
{!hydrated ? null : mode === "setup" ? <SetupPanel onStart={...} /> : <遊戲 />}
```

`hydrated` 這道閘是必要的：persist 的值要等 client 才有，直接渲染會 hydration mismatch。SEO 區塊在 `PageTemplate` 裡照常 SSR，只擋遊戲本體。

`SetupPanel` 介面固定 `({ onStart }: { onStart: () => void })`，自己讀寫該遊戲的 store，底部一顆 `<Button size="lg" disabled={!!error}>`。回設定走 `SettingsButton onClick={() => setMode("setup")}`；會丟掉進行中的局面時先跳確認。

配合介紹頁時，設定放進 Dialog，外殼一律用 `StepSetup`（`components/organisms/StepSetup.tsx`）：給 `steps`（每站 `label`／`icon`／`summary`／`done?`／`content`）、`blocker`、`startLabel`、`onStart`，它負責左側步驟側欄、捲動內容、底部固定列（一句總結＋上一步／下一步，最後一站才是開始、`blocker` 有值就擋住並顯示原因）。`DialogContent` 固定 `max-w-4xl gap-0 overflow-hidden p-0`。每站內容自己帶 `h3` ＋ `DialogDescription`。實例：計分板（組別／外觀）。

互斥選項用 `Tabs`（有各自內容）或長得一樣的 radiogroup（純單選）。radiogroup 一律 `RadioGroup` ＋ `SELECTED_OPTION` 的膠囊，不手寫 `<label>` 配 `border-primary`。側欄的 `summary` 要短到不被截斷（「困難以下・12 題」，不寫「可出」）。載入慢的遊戲在開 Dialog 時背景預載程式碼與素材（`lib/monopoly/preload.ts`），按開始就不用等。

### 分享連結

老師設定完，把設定（名單、牌組、題目…）分享給別的老師。有 `StepSetup` 設定的單元都要有：大富翁、轉盤、扭蛋機、一番賞、爬格子、骰子、翻翻配對、九九乘法、計分板、領地戰、終極密碼、讀時鐘。金錢的難度設定不持久化，不分享。

**兩種連結，同一份 payload：**

| | 完整連結 | 短連結 |
|---|---|---|
| 長相 | `<pages[key].path>#setup=<payload>` | `/s/<8 碼>` |
| 存在哪 | 網址本身 | Upstash Redis（`lib/short-link.ts`） |
| 期限 | 不會過期、離線可開 | 正式站 6 個月、本機與 preview 30 天；打開或重複分享時剩不到 1 個月就延到 1 個月 |

payload 放 `#` 不放 query：不送到伺服器、沒有長度上限。壓縮與編碼在 `lib/share/codec.ts`；各單元只寫「設定 ⇄ 純文字」，慣例（分隔字元、版本號）寫在那個檔案開頭。**改格式就加版本，舊連結還在別人手上。** decode 面對的是別人給的字串，任何不對一律回 `null`。

**加進一個新單元：**

1. `lib/<game>/share.ts`：`defineCodec(serialize, parse, prepare?)`，只放要分享的欄位 —— 音效開關、進行中的進度、分數不放。會變大的內容（翻牌照片）在 `prepare` 裡縮到預算內：它只在瀏覽器端、分享那一刻跑，老師本機存的不動。在 `lib/share/units.test.ts` 的 `samples` 補一份。
2. `lib/share/units.ts` 的 `SHARE_CODECS` 加一行，key 用 `pages.config` 的 key（短連結靠它導回 `pages[key].path`；有連結在外面之後不能改名）。API 與 `/s/[id]` 自動吃到。
3. 設定面板給 `StepSetup` 傳 `share={{ unit, setup }}`。setup 取**面板正在編輯的草稿**（一番賞的 `draft`、計分板框裡的名單），不是 store 裡上次存的。按鈕只在最後一步出現，有 `blocker` 時不能按。
4. 頁面呼叫 `useSharedSetup(unit, (setup) => { 寫進 store; 打開設定 Dialog })`。toast、到期日、清掉網址都在 hook 裡。
5. `lib/seo-content.ts` 該單元的 FAQ 補一題怎麼分享。

**完成條件：** 本機把設定改成跟預設不同 → 分享 → 用乾淨的瀏覽器 context 打開短連結，該單元 localStorage 的設定跟送出的一致、設定 Dialog 開著、右下角 toast 有到期日；`pnpm test` 的 `units.test.ts` 綠。

**陷阱：**

- **短連結 id 是內容雜湊**（SHA-256 前 8 碼），同內容同 id。伺服器先 decode 再自己 encode 才算雜湊 —— 不同瀏覽器的 deflate 輸出不一樣。撞到不同內容才退回隨機 id（`SET NX` 後比對 value）。
- `lib/short-link.ts` 有 `import "server-only"`，token 只活在 `/api/share` 與 `app/s/[id]`。env 用 `KV_REST_API_URL`／`KV_REST_API_TOKEN`（見 `.example.env.local`），沒填時分享視窗只給完整連結。
- 本機、preview、正式站**共用同一個 Redis**，所以 TTL 看 `VERCEL_ENV`；免費額度 256MB、每月 50 萬指令，`/api/share` 每 IP 每分鐘 5 次（本機驗證多個單元會撞到，隔一分鐘再測）、payload 上限 64KB（`SHARE_MAX_HASH`，超過時分享視窗直接說原因、只給完整連結；翻牌照片先壓到 `SHARE_IMAGE_BUDGET`，最低一級還放不下就提示圖片過大）。
- 「有沒有延長」看打開前剩多少（差超過一天才算）：本機 TTL 等於延長量，用 `EXPIRE GT` 的回傳值判斷會每次都說有延長。
- React hook 只用 Next 內建 React 有的 API：`useEffectEvent` 型別與 vitest 都過，頁面執行時才 500。
- `app/api/**/route.ts` 只能 export HTTP method 與 route 設定，常數留在檔內。
- 動態路由（`/s/[id]`）不進 PWA precache，`next.config.js` 的 `pageUrls` 已排除含 `[` 的路徑。
- 全站共用 `app/layout.tsx` 裡那一個 Toaster（右下角），單元裡直接呼叫 `toast.*`。

### 頂列鈕

`ACTION_BTN` 與 `Tip` 從 `GamePageTemplate` export 出來給非模板頁重用，六個自訂版型頁因此手感一致。

順序是硬約定：重新出題 → 設定 → 提示 → 音效 → **全螢幕永遠最後一顆**。外面包 `<TooltipProvider delayDuration={350} skipDelayDuration={600}>`。

`Tip` 裡面要包一層 `<span>`（動畫 icon 與 `FullscreenButton` 沒轉出 ref，`asChild` 定位不到）。每顆都要自己的 `aria-label`，讀螢幕器不靠 tooltip。只在 play 模式給：`actions={actions || undefined}`。

### 邊角控制

工具頁的主要操作貼螢幕邊，讓中間留給投影要看的東西：計時器是右下角直排圓鈕（最常按的開始鈕最大、放最下面、計時中變紅），噪音計是右邊置中的直立刻度尺。滿版的 3D 場景（轉盤、扭蛋機、鋪軌大作戰）整個鋪滿，鏡頭用 `useInsets` 的框避開頂列與設定卡。

**右下角操作鈕**是給老師站在大螢幕／觸控白板前按的：手指點得到、教室後排看得出按了什麼。有「一直會按的主動作」的工具頁都用這一組，頂列只留設定類。規格照計時器（`app/timer/page.tsx`）：

- 容器 `fixed right-6 bottom-6 z-(--z-sticky) flex flex-col items-center gap-3`，直排。
- 次要鈕 `size-16 rounded-full p-0`（`variant="outline"`）；主鈕只有一顆，`mt-2 size-24 rounded-full p-0 text-xl font-bold`，放最下面。按壓一律 `transition-transform duration-press ease-out active:scale-[0.97]`。
- 主鈕只放字（「開始」「旋轉」「轉扭蛋」），不加 icon —— 字就是它的可及名稱；次要鈕只放 icon，一定要給 `aria-label`。
- 動作不能做時 `disabled`，不要藏起來讓位置跳動；進入另一個階段（一番賞撕票）才整組收掉。
- 實例：計時器（時間／重設／開始）、轉盤（旋轉）、扭蛋機（轉扭蛋／打開／繼續抽，`components/draw/DrawControls.tsx`）、骰子（擲骰）、爬格子（全部揭曉／上一位／下一位／爬下一位）。

一律包 `StageFixed`（`components/templates/StageFixed.tsx`），裡面再寫 `position: fixed`。全螢幕時 `[data-stage-inner]` 帶 transform 做等比縮放，直接寫在 children 裡的 fixed 會改以它為準、縮進舞台框；`StageFixed` portal 到沒有 transform 的 `#game-stage`，一般與全螢幕都貼著螢幕邊。內容區記得留出按鈕的寬度（計時器 `pr-28 sm:px-28`），手機上才不會蓋到。

### 全螢幕

三件套缺一不可：`id={GAME_STAGE_ID}`、`data-stage-inner`、`data-unit={key}`。

全螢幕只顯示 `#game-stage` 那棵子樹，portal 到 `body` 的浮層會被擋在外面。`dialog.tsx` 與 `popover.tsx` 都已經在全螢幕時改掛進 `document.fullscreenElement`；新增會 portal 的元件照同一招做。

`FullscreenButton` 量 `[data-stage-inner]` 算出 `--fs-scale` 等比縮放；per-unit 微調在 `styles/globals.css` 用 `#game-stage[data-unit="..."]`。不支援 element fullscreen（iOS Safari）時那顆鈕不渲染，不給壞掉的按鈕。

### 題庫

匯入 Excel 題目的單元（大富翁、領地戰、終極密碼）長一樣，新單元照 `components/territory/SetupPanel.tsx` 抄：

- 第一站「題庫」：`Tabs` 內建／自訂，內建給 `QuestionPreview`。
- 拖放區整塊是 `<label>`（點哪裡都能選檔），帶 `Upload` icon 與 `transition-[background-color,border-color]`。
- 「下載題庫範本」帶 `Download` icon，換成「已複製提示詞」時兩段字疊在同一格，寬度不跳。
- 題型不合的題目不退件，匯入時略過並用 warning 講幾題；解析錯誤清單加 `max-h-40 overflow-y-auto`。
- blocker：內建題庫抽不到題講原因；自訂還沒選檔用空字串（擋住但不亮紅字）。
- 第二站放難度上限，與題庫分開。

### 答題回饋與慶祝

回饋分兩層，各自照下面挑。

**每一題的回饋看節奏，一個單元只走一個管道**（投影畫面兩處講同一件事是噪音）：

| 節奏 | 回饋 | 例子 |
|---|---|---|
| 快：一題幾秒、連續作答 | 按鈕本身變色 —— 正解轉綠、選錯轉紅加 `quiz-shake`，自己跳下一題。不噴紙屑、不彈卡 | 九九乘法 `components/multiplication/Quiz.tsx` |
| 慢：全班盯著一題揭曉 | 中央斜貼的紙膠帶回饋卡；按鈕按下後只 `disabled`（`disabled:opacity-100` 保持外觀） | 終極密碼 `FeedbackOverlay.tsx` |

**結算一定要有慶祝** —— 一輪、一局、一次破關結束的那個畫面，每個單元都要有。挑一個既有的改：

| 結算 | 元件 |
|---|---|
| 練習結束，分數從 0 跳上去 | `components/multiplication/FinishCelebration.tsx` |
| 揭曉一個大數字（數字砸下、震一下） | `components/organisms/SlamCelebration.tsx`，有 story |
| 破解：鎖搖晃後炸開 | `components/ultimate-password/WinCelebration.tsx` |
| 分隊對戰：隊旗插進棋盤 | `components/territory/VictoryOverlay.tsx` |
| 分隊對戰：中央畫出獲勝隊的記號 | `components/morris/MorrisVictory.tsx` |

慶祝的寫法：

- **紙膠帶一定貼、一句依得分的鼓勵**，低分也給（「繼續加油！」）。紙屑留給表現好的：九九乘法答對八成以上才噴、全對再加兩側的砲。
- **對著一個落定的時刻排**：元件算出 `--hit` 傳進 CSS，彈跳、紙屑、`playVictorySound`、紙膠帶都對齊它。
- **基底就是最後的樣子**，`prefers-reduced-motion` 時拿掉動畫就是結果；跳分這類 JS 時序直接顯示終值。
- 紙屑一律走 `StageConfetti`（`components/organisms/StageConfetti.tsx`）：canvas portal 進 `#game-stage`，全螢幕投影時也看得到，降低動態效果時不噴。直接呼叫 `canvas-confetti` 會掛在 body，全螢幕時被擋在外面。顏色與砲的寫法在 `lib/helpers/confetti-effects.ts`（`paperBurst`／`paperCannons`／`originOf`）。
- 動畫帶 `transform` 的大數字會疊到上方的可點元素上擋住點擊；上方有按鈕或 tab 時給它 `relative z-10`。
- e2e 或截圖腳本用 `addInitScript` 把 `Math.random` 固定成常數時，每片紙屑的隨機值都一樣，會疊成一片 —— 那是測試的假象，不是壞掉。要看紙屑就別固定亂數，改寫 store 決定答案。

完成＝全螢幕下看得到結算慶祝、亮暗兩色的字都讀得清楚、開了減少動態效果仍直接看到結果。

### store

`lib/<game>/store.ts`，一律 `create()(persist(..., { name: "<kebab-name>" }))`，一頁一個 localStorage key。存什麼、不存什麼見下面的約定表；計分板的分數與一番賞的卡池是刻意的例外，兩者的 FAQ 都有說明。終極密碼的進行中局面另開一個 store 存 `sessionStorage`（`lib/ultimate-password/store.ts` 的 `useUltimatePasswordProgress`）：投影時誤按重新整理接著玩、直接回到遊戲不經過介紹頁，關掉分頁才清空。改過持久化結構才需要 `version` + `migrate`。

音效開關是 `sound: boolean` + `setSound`，由 `SoundToggleButton` 驅動。

## 使用者看得到的約定

漏掉這些不會噴錯，只會讓網站前後不一致 —— 使用者說不出哪裡怪，但會覺得怪。

| 約定 | 內容 |
|---|---|
| 知道自己在哪 | 教材頁、分類頁與滿版遊戲都有麵包屑，一路點得回分類頁與首頁。學生專用畫面（搶答）刻意不給，那支手機只有一個任務 |
| 內容自己決定 | 名單、牌組、題庫、獎項、金額範圍由老師自訂，不寫死在程式裡 |
| 設定會記住 | 老師調過的設定留在這台裝置，下次打開還在；學生玩到一半的進度重整就沒了（終極密碼例外：局面存 sessionStorage，重整接著玩） |
| 回得去 | 「恢復預設名單／牌組」與「全部放回」是固定字眼，頂列 `aria-label`、剩餘數、抽完提示三處用同一個詞 |
| 有聲音就能關 | 會發出聲音的頁就給一顆開關，放頂列。開關本身也是設定，一樣要被記住 |
| 沒有壓力 | 教材類不計時、不計分、不排名、不扣分。答錯停留得比答對久，並把正解標出來，鼓勵重試 |
| 分享帶得走 | 有設定的單元給「分享設定」：短連結與完整連結並列，短連結標出失效日期；打開別人的連結先進設定讓老師確認，不直接開局 |
| 上限講明 | 名單 60 個、每項 20 字、翻牌 2–15 組、計分板 2–40 組、爬格子 2–30 人、骰子 1–6 顆且每面 6 字。UI 上以「已用 / 上限」呈現；超限時錯誤訊息出現在「開始」上方，同時 disable 按鈕 |
| 免費免註冊 | 全站無登入、無付費牆、無廣告。學生搶答只要一個名字，不建帳號 |
| 可離線 | 素材要放 `public/` 的 images｜3d_model｜sounds｜lottie｜icons｜fonts 之一，用固定路徑才抓得到。離線導頁落在 `/offline` |
| 投影優先 | 全螢幕只把 `#game-stage` 丟進去，頂列與下方 SEO 區塊自然不入鏡 |
| 鍵盤走得完 | 主要流程要有鍵盤路徑。canvas 一律 `aria-hidden`，另外給 sr-only 的真按鈕清單當替代路徑 |
| reduced-motion | 收掉的是位移與 3D，結果照樣揭曉、資訊一個都不少 |
| 退回不重播 | 「上一頁」不重放進場動畫、捲動位置還原（`lib/back-navigation.ts`） |

目前站上有一處還沒滿足這張表，新頁照表做就好：計時器有開關但沒被記住（`app/timer/page.tsx` 用 `useState`，是全站唯一沒 persist 的音效開關）。

**文案與實作是同一份契約。** 改了玩法就要改 `app/pages.config.ts` 的 `intro` 與 `lib/seo-content.ts` 的 `faq` —— 那份同時餵給頁面、搜尋引擎和 `llms.txt`，寫錯一次錯三個地方。刪掉一個設定就把講它的那題 FAQ 一起刪掉。

## 收尾

`pnpm test`、`pnpm lint`、`pnpm lint:tokens` 都乾淨。

動到按鈕文案、可及名稱或首頁目錄時跑 `pnpm test:e2e` —— e2e 一律用中文可及名稱選取元素，文案改了就會紅。它跑在 port 3100 且 `reuseExistingServer: false`，開發用的 dev server 要先停掉。
