---
name: design-system
description: TeachBox100 的紙感設計語言 —— 色彩、字級、層級、動效的 token 與挑選規則。寫或改任何 UI 之前讀：新元件、改版型、調顏色、加動畫、開新頁。Read before writing or changing any UI in this repo.
---

# TeachBox100 design system

**Token 的值住在 `styles/globals.css`，這份只講怎麼挑。** 值寫兩份就會有兩個版本。

## 動手前

1. 跑 `pnpm storybook`，看 Foundations 三頁（色彩、字級、動效）與既有元件 —— **要的東西多半已經有了**。
2. 開 `styles/globals.css`，看 `@theme inline`（產生 utility）與 `:root` / `.dark`（值）。
3. 照下面四張表挑 token。表上沒有的角色，先問這個角色是不是真的新的 —— 多半是既有 token 換個名字。
4. 可按的東西補 `active:scale-[0.97]`；有位移的動畫在 `@media (prefers-reduced-motion: reduce)` 收掉位移、留住透明度。
5. 跑 `pnpm lint:tokens`。改到共用元件再跑 `pnpm test:stories`（需要 Storybook 開著）。
6. 改到 `--paper` / `--ink` / `--brand-*` 的值 → 同步 `lib/design-tokens.ts`，`pnpm test` 會比對兩邊。

**完成條件：`pnpm lint:tokens` 乾淨，而且亮色與暗色都親眼看過。**
站上還沒有暗色切換 UI，在 devtools 給 `<html>` 加 `class="dark"`；Storybook 有工具列可切。

## 色彩

品牌四色是從 `public/images/decor/blob-*.webp` **取樣**來的。重生那些色塊要重新取樣並同步
`:root`，否則卡片分類點會跟背景差一階。

| 要表達的 | 用 |
|---|---|
| 頁面底、卡片底 | `bg-paper`（頁）、`bg-card`（卡）、`bg-muted`（凹下去的區塊） |
| 次級底、選取態 | `bg-secondary` / `bg-accent`（hover） |
| 主要文字 / 次要文字 | `text-foreground`、`text-muted-foreground` |
| 分隔線 / 較實的邊 | `border-border`、`border-stone`、`border-ink` |
| 主要行動、焦點環 | `bg-primary`、`ring-ring` |
| 答對、答錯、提醒、資訊 | `text-success` / `bg-success-soft` + `text-success-ink`，另有 `danger`、`warning`、`info` 三組同樣結構 |

`-soft` 是底色、`-ink` 是壓在 soft 上的字色。**`text-warning` 當字色對比不足，要字就用 `text-warning-ink`。**

**顏色只出現在插圖、狀態、分類點。** 卡片本身一律 `bg-card` —— 八張卡各一個底色會變雜貨店。
首頁是唯一例外（2026-12-07 定案）：每站一個素色底、目錄卡片用六個淡色，因為漂浮的方塊要排成那些卡片。
顏色在 `components/home/stage.ts` 與 `app/home.config.ts`，樣式在 `components/home/home.css`，別搬到其他頁。

canvas 與 particle 引擎吃不到 CSS 變數，那裡 `import { BRAND } from "@/lib/design-tokens"`。
DOM 與 inline SVG 走 class 或 `fill="var(--brand-red)"`，那條路徑才跟得上暗色。

## 字級

| 角色 | class |
|---|---|
| 品牌名 | `text-display`；首頁的 TeachBox100 另用 Bungee（`home.css`，字型檔只有那幾個字元，不能拿去寫別的字） |
| 分類頁標題 | `text-hero` |
| 頁面副標 | `text-h1` |
| 區塊標題 | `text-h2` |
| 卡片標題 | `text-h3` |
| 內文 | `text-body` / `text-body-lg` |
| 說明、chip | `text-caption` |

每一級都自帶行高、字重、字距，**不必再補 `leading-*` `font-*` `tracking-*`**。

遊戲場景裡吃螢幕的大數字（計時器、九九乘法的題目、噪音計）是**逐場調過的**，
留在元件裡寫 `text-[clamp(...)]`。

中文行高一律 ≥ 1.7，這些 token 已經帶好了。中文沒有斷詞，桌機長句用
`<br className="hidden lg:inline" />` 斷在句號。

## 層級

跨頁的堆疊用 `z-(--z-sticky|--z-header|--z-overlay|--z-modal|--z-toast)`，值在 `:root`。
元件內部的區域堆疊（卡片上的徽章、進度條）留 `z-10`，那不是全站層級。

`components/atoms/shadcn/**` 與 `components/molecules/sheet.tsx` 是 vendored 的，
維持上游的 `z-50`，升級時 diff 才乾淨。

## 動效

| 元素 | 時長 |
|---|---|
| 按下回饋 | `duration-press` |
| hover、顏色變化 | `duration-hover` |
| 進場 | `duration-enter` |
| 退場 | `duration-exit`（比進場快：進場是使用者在等，退場是系統在回應） |
| 翻牌、轉場 | `duration-flip` / `duration-slow` |

曲線用 `ease-out`（進出場）、`ease-in-out`（畫面上的移動）、`linear`（等速）。
`--ease-out` / `--ease-in-out` 已覆寫成有力道的版本。

四條規則：

1. `transition` 列舉屬性（`transition-[transform,box-shadow]`），只動 transform 與 opacity。
2. hover 位移用 `hover:-translate-y-[3px]` —— scale 會讓 `next/image` 糊掉。
3. 進場從 `scale(0.95)` + `opacity-0` 起步，現實裡沒有東西從 `scale(0)` 冒出來。
4. 環境動畫（背景浮動、視差）要慢、幅度小、不旋轉，並接 `prefers-reduced-motion`。

鍵盤觸發的動作不做動畫 —— 一天按上百次的東西，動畫只會讓它變慢。

換頁有兩種，看單元有沒有 3D 要等：

| 換頁 | 用 | 時長 |
|---|---|---|
| 進出有 3D 的單元（`WIPE_PAGES`） | 筆刷 `components/atoms/Wipe.tsx` | `--wipe-time` 0.6s；整段播放速度用 `--wipe-ms` 調 |
| 其他單元（翻牌配對、終極密碼、金錢、時鐘…） | view transition 淡入淡出 | 0.2s（`::view-transition-*`） |

兩個值都在 `styles/globals.css`，別在元件裡另寫時長。

Tailwind v4 的 `hover:` 已內建包在 `@media (hover: hover)`。

## 遊玩頁的共用元件

開始之後就沒有頂列，按鈕直接浮在場景上。場景顏色有深有淺，所以這些元件都自帶底色。
擺放順序與要傳的 props 在 unit-page skill，這裡只講長相。

| 要做的 | 用 | 長相 |
|---|---|---|
| 遊玩頁的圓鈕 | `PLAY_BTN`（`lib/ui-classes.ts`），由 `PlayBar` 排好 | `bg-card` 加 `border-border` 加 `shadow-xs`，手機 `size-10`、桌機 `size-11`，icon 20px。桌機左右各一直排，手機上面一排 |
| 圓鈕的說明泡泡 | `Tip`（`GamePageTemplate.tsx`） | 直排的鈕傳 `side="left"`／`"right"`，泡泡才不會蓋到上下那顆 |
| 離開、重新開始的確認 | `ConfirmDialog`（`components/atoms/ConfirmDialog.tsx`） | 原生 `<dialog>`，背後 `bg-ink/40`，標題 `text-h3`，取消用 outline、確認用主色。第三個選項（例如「直接結算」）放 children，會排在兩顆中間 |
| 暫停 | `PlayBar` 內建 | 全畫面 `bg-ink/45` 加上一顆 `bg-card` 的「繼續遊戲」藥丸，層級 `--z-sticky` |
| 答題框 | `TeamQuestionCard` 加 `TeamQuestion` | 粗隊色外框，隊名卡在上緣。尺寸用 `cqw`，外層要有 `@container`。不分紅藍隊的傳 `color`（#rrggbb），字色會自己挑墨色或紙色 |

圓鈕屬於工具，維持扁平，不用遊戲動作那種厚按鈕。厚按鈕只給遊戲動作與確認。

`PlayBar` 的圓鈕在 `--z-overlay`，設定卡也在這一層，開著時會從上到下把圓鈕蓋住。

## 首頁場景配色

首頁浮島有六套配色：春、夏、秋、冬、峽谷、午夜。清單在 `components/home/theme.ts`，色票在 `components/home/islands/themes.js`。
沒選過的話跟著月份走，選了就記在這台裝置上。練習單元（時鐘、金錢、九九乘法、噪音計）的場景用同一套，跟著首頁選的季節走。這是場景的配色，**不是全站的暗色**，別把它接到 `.dark` 或 token 上。
切換鈕是 `ThemeSwitch`，跑不動 3D 時由 `home.css` 收掉。

## 已廢止（看到就改掉）

| 舊寫法 | 現在 |
|---|---|
| `bg-gray-100`、`text-gray-700`、`bg-blue-50`… | 語意 token |
| `bg-white` / `bg-black` | `bg-card` / `bg-paper` / `bg-ink` |
| `transition-all duration-300` | 列舉屬性 + `duration-hover` |
| `hover:scale-105` | `hover:-translate-y-[3px]` |
| `bg-gradient-to-br from-background via-muted/30` | `bg-paper` + 格線（`Background.tsx`） |
| `backdrop-blur` 卡片、`blur-xl` 光暈 | 實色 `bg-card`（紙感語言不用玻璃） |
| 常駐 `animate-pulse` 狀態點 | 刪掉 |
| 每個選項一個色相的 RadioGroup | `SELECTED_OPTION`（`lib/ui-classes.ts`） |
| 手寫 `text-[clamp(...)]` 的標題 | 字級 token |
| 頂列的 ghost 圓鈕 `ACTION_BTN`、自己組一排 `actions` | `ACTION_BTN` 現在只是 `PLAY_BTN` 的別名。遊玩頁用 `setup.play`（`PlayBar`），`PageTemplate` 的 `actions` 改傳物件（`onSettings`、`sound`、`reset`、`hint`），不再傳 JSX |
| 各單元自己做的答題框、確認視窗 | `TeamQuestionCard`、`ConfirmDialog` |

## Storybook

共用元件的清單就是 Storybook 本身：`pnpm storybook`（6006 埠）。分四層 ——
Foundations（token）、Primitives（vendored 的 shadcn）、Atoms、Molecules。
工具列右上角可切亮暗，每個 story 兩邊都要看得下去。

**新增共用元件就補一個 `.stories.tsx`**，放在元件旁邊。story 用真的 props 與真的文案，
不要 lorem ipsum —— 中文的字寬與換行跟英文差很多，假字看不出版型會不會爆。

`pnpm test:stories` 會把每個 story 開一次，渲染錯誤（缺 provider、缺 prop）當場失敗。
`storybook build` 只保證打包得起來，不保證畫得出來。

單元頁專屬的元件（`components/monopoly/**`、`wheel`、`memory`、`gacha`、`scoreboard`…）
沒有 story：它們綁自己的 store 與遊戲狀態，抽出來看沒有意義。

## 相關檔案

- `styles/globals.css` —— 所有 token、keyframes、全螢幕版型
- `lib/design-tokens.ts` —— 給 canvas 的色票副本，由 `lib/design-tokens.test.ts` 守著
- `lib/ui-classes.ts` —— 跨元件共用的 class 組合（`PLAY_BTN`、`SELECTED_OPTION`、`ANSWER_GRID`…）
- `components/molecules/PlayBar.tsx` —— 遊玩頁的圓鈕、確認與暫停
- `components/organisms/TeamQuestionCard.tsx` —— 所有出題遊戲共用的答題框
- `scripts/check-design-tokens.mjs` —— `pnpm lint:tokens` 跑的規則
- `scripts/check-stories.mjs` —— `pnpm test:stories` 跑的 story 渲染檢查
- `.storybook/` —— Storybook 設定與 Foundations 三頁
- `docs/superpowers/specs/2026-09-02-home-redesign.md` —— 2026-09-02 改版的完整脈絡與生圖規範
