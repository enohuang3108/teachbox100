# TeachBox100 · factory

agent 冷啟動時讀這份：哪些能自己驗證、哪些動作要停手。框架契約見 `~/agent-kit/factory/README.md`；
測試分層、各階段跑什麼與行為矩陣在 `docs/testing.md`。

## Surfaces

| surface | 主要 | 建置／啟動 | ready 判斷 | 雲端 Linux 可驗證 |
|---|---|---|---|---|
| 網站（Next.js 15 App Router，21 個單元＋首頁、分類頁） | ✅ | 人手開的在 3100（`pnpm dev`）。agent 另開：`E2E_PORT=3199 NEXT_DIST_DIR=.next-e2e pnpm test:e2e <檔>`（Playwright 自己起 server）；3D 單元（一番賞）加 `E2E_SERVER_MODE=production` | `curl -sf http://127.0.0.1:3199/` 回 200 | ✅ headless Chromium；canvas／3D 需要 GPU 才準 |
| PWA 離線（`@serwist/next` service worker） | | `pnpm build && pnpm start`（dev 不註冊 SW） | 瀏覽器 `navigator.serviceWorker.controller` 不是 null | ✅ |
| 分享連結 API（`app/api/share`，Neon＋Upstash Redis） | | 跟網站同一台 server；需要 `.env.local` 的 `DATABASE_URL`、`DATA_KEY`、`KV_REST_API_*` | `POST /api/share` 回 200 | ⚠️ 要金鑰；次數限制寫進**正式共用的 Redis**，連結寫進 `DATABASE_URL` 指的那個庫（見 Doors #10） |
| 計分板搶答（WebRTC＋公開 nostr relay） | | `LIVE_WEBRTC=1 pnpm test:e2e e2e/scoreboard-live.spec.ts` | 兩個學生瀏覽器加入房間 | ⚠️ 要能連外網的 relay；真手機斷線重連只能實機 |
| 麥克風、觸控手感、音效、投影可讀性 | | — | — | ❌ 真機，見 `docs/testing.md` 第三欄、`docs/qa/cases/` |

不准做的事：`next dev` 跑著時刪 `.next` 或在同一個 distDir build（白畫面）；收尾 `pkill -f "next dev"`（會殺掉使用者 3100 那台）。

## Gates

M 系列 Mac 的耗時。

| gate | 指令 | 耗時 |
|---|---|---|
| lint | `pnpm lint`（oxlint type-aware） | 2 秒，有 warning 無 error |
| 型別 | `pnpm exec tsc --noEmit` | 6 秒，0 個錯；`next.config` 設 `ignoreBuildErrors: true`，build 不擋，要自己跑 |
| 設計 token | `pnpm lint:tokens` | 1 秒 |
| 單元測試 | `pnpm test`（Vitest，384 項） | 3 秒 |
| E2E | `pnpm test:e2e <檔>`（檔名前不加 `--`，否則跑全套）；版型基準 `e2e/visual.spec.ts`。**會排隊**：`test:e2e`、`.factory/test push／release`、`.factory/verify drive` 與 production build 都經過 `.factory/bin/slot`，跟 heartbot、weather 共用這台機器的一條隊伍（`testq`），這個專案同時最多 `config.json` 的 `test_slots` 份。要等時印「排隊中」與編號；`testq status` 看誰在跑、在等什麼，斷線用 `testq wait <編號>` 接回。直接 `pnpm exec playwright test` 會被 hook 擋下。每次最多 2 個 worker（`playwright.config.ts`） | 未量；單檔含起 server 約 1–2 分，前面有人跑時再加等待 |
| Storybook | `pnpm test:stories` | 未量 |
| commit 前 | `.githooks/pre-commit` → `.factory/test commit <staged 檔>`：同「停下前」＋staged diff 的秘密掃描（`.factory/bin/secret-scan`） | 同「停下前」 |
| push 到 main 前、factory 的 Gate | `.githooks/pre-push`、`.factory/checks` → `.factory/test push <改到的檔>`：同上＋全部單元測試＋分支的秘密掃描；動到產品程式碼再加 production build 與對應單元的瀏覽器測試（對照在 `specs_for`，`.factory/test specs <檔>` 只列不跑）。其他分支不跑 | 三個單元 1 分 26 秒（閒置時），負載高時 build 就要近 4 分 |
| release、weekly | `.factory/test release`（`/qa-test` 叫）、`.factory/test weekly` | 未量 |
| CI | **沒有**（repo 沒有 `.github/`）。Vercel 只做 build | — |
| 停下前 | `.factory/test stop <檔>`（Stop hook 自動跑）：lint、`tsc`、`lint:tokens`、同名單元測試，每個工具整批只跑一次；`e2e/` 不跑 Playwright。JSON、Python、shell 只檢查語法。只在 `brigade-trust` 過的 clone 自動跑 | 252 個檔 9 秒，單檔 4 秒；新 checkout 第一次 `tsc` 較久 |

## Doors

one-way 全部在 `one-way-doors`，由 hook 擋下；改規則後跑 `~/agent-kit/brigade/bin/brigade-doors-test`。
分類由使用者逐項確認。

| # | door | 分類 | 理由 | 回滾 |
|---|---|---|---|---|
| 1 | `git push` 到 `main`（Vercel Git 整合自動部署正式站，推測自 `docs/seo/history.md:75`） | one-way（政策） | 老師可能正在課堂上用；部署由使用者用 `!` 執行 | `git revert <sha> && git push origin main`（人做）或 Vercel 後台 Instant Rollback |
| 2 | 改寫遠端歷史：`push --force`／`-f`／`--force-with-lease`、`--delete`、`:ref`、`+ref`、`--mirror`、`--prune` | one-way | 遠端歷史消失 | 無 |
| 3 | 丟棄未提交的改動：`checkout --`／`checkout .`／`-f`、`restore`、`reset --hard`、`clean -f`、`stash drop/clear`、`switch --discard-changes` | one-way | 使用者手改的檔案會一起消失。還原自己的暫存改動：先 `cp` 備份、再 `cp` 回來 | 無 |
| 4 | Vercel CLI：`--prod`、`rollback`、`promote`、`remove`／`rm`、`redeploy`、`alias`、`env add/rm/update`、`domains add/rm` | one-way | 動到正式站；env 沒有歷史 | 無 |
| 5 | Upstash Redis 刪資料：REST `/del`、`/flushdb`、`/flushall`、`redis-cli del/flush*`、`.del(` | one-way | 本機與正式站共用同一個 Redis，刪掉的是老師以前分享出去的連結與贊助紀錄 | 無 |
| 6 | `pnpm seo:indexnow`（送 sitemap 到 IndexNow） | two-way | 重送只是再通知搜尋引擎一次，無害 | 不需要；照慣例部署後跑 |
| 7 | `gh issue create/comment/close` | two-way | 自己的 repo；`qa.md:91` 仍規定 issue 內文先給使用者看 | `gh issue delete <n> --yes`、`gh issue reopen <n>` |
| 8 | 一般 `git push`（非 main 分支） | two-way | 只產生 Vercel preview | 刪遠端分支屬 #2，要人做 |
| 9 | `pnpm build` 上傳 Sentry source map（`.env.sentry-build-plugin` 有 token） | two-way | 只是符號檔 | Sentry 後台刪 release 檔案 |
| 10 | dev／e2e 建分享連結寫進 `DATABASE_URL` | two-way | 非 production 的連結 30 天自動過期（`lib/shares.ts`） | 等 TTL |

不算 door：計分板對公開 nostr relay 只送 ephemeral event；`pnpm seo:rank` 只讀 GSC、結果寫進本機 `docs/seo/history.md`。

`one-way-doors` 只看得到 agent 直接下的 Bash 指令；寫成腳本、`sh -c "…"`、在 main 上打裸的 `git push`（沒寫分支名）都擋不到，那類動作照上表自己停手。
agent 推分支一律寫出分支名：`git push -u origin <branch>`。

## Rules

每條規則都配上執行它的東西。人糾正 agent 時：修那個錯，並加一列；已經在表上卻沒有東西擋住＝重犯，往更高一層修。錯不可能再發生時，刪掉那列。
每條的紅綠證明寫在加它的 commit 訊息。

| 規則 | 執行者 |
|---|---|
| 第二台 Next server 不共用使用者 3100 的 `.next` | 架構：`playwright.config.ts` 在 port 不是 3100 時自動設 `NEXT_DIST_DIR=.next-e2e-<port>`；`.factory/verify` 用自己的 `.next-brigade-<n>` |
| 不按名稱殺 next、不砍 `.next` | hook `guard-doors.sh`，door 6 |
| agent 不在 main 上 commit | git hook `.githooks/pre-commit`（`CLAUDECODE=1` 且在 main 時擋） |
| 不發佈到 claude.ai artifact | 專案 hook `.claude/settings.json` PreToolUse `Artifact`（只擋 publish） |
| 說「修好了」之前要有這次改動之後的證據 | hook `require-evidence.sh`（Stop，**目前只警告**；跑滿一週沒有誤報、使用者同意後 `touch .factory/enforce-evidence` 改成擋下）＋ `.factory/verify` |
| 壞掉的型別、token、單元測試不進 commit；build 或對應單元壞掉不進 main | git hook `.githooks/pre-commit`、`.githooks/pre-push`（`.factory/test`）|
| 顏色、z-index、transition 走 design token | `pnpm lint:tokens`；`.factory/test stop` 停下前報 |
| shell 變數後面不直接接全形字元 | `brigade-shell-lint`（`.factory/test` 改到 shell 時） |
| 部署（push main）、改寫遠端歷史、丟棄未提交改動、Vercel CLI、刪 Redis 由使用者執行 | hook `guard-doors.sh`，door 1–5 |
| 回覆一律用繁體中文（臺灣） | 全域 hook `reply-language.sh` |

駁回（使用者決定）：加了沒要求的文字或裝飾（約 12 次）、動畫有破綻（約 7 次）、外觀醜或不像其他單元（約 6 次）、同一件事要講第二次（約 3 次）、入口放錯位置（2 次）。這些屬於判斷，不設規則，auto-memory 照舊留著。
證據不足（只有 1 次）：`pnpm test:e2e` 多加 `--`、只在瀏覽器跑的套件會讓 build 壞掉。再發生一次就補進來。

## 平台限制

- **網站、PWA、分享連結 API**：雲端 Linux 可以跑 `pnpm lint`、`pnpm test`、`pnpm test:e2e`（headless Chromium）。建分享連結要資料庫與 Redis 金鑰；沒金鑰時只跑 `lib/shares.test.ts`（PGlite）、`lib/short-link.test.ts` 這類測試
- **canvas、three.js（一番賞、扭蛋機）**：headless 沒 GPU 時畫面與時序不準；計時別用 Playwright `waitFor`；要在 Mac（真 GPU）或開 GPU 的 headless 跑
- **計分板 WebRTC**：要能連公開 nostr relay（`scripts/probe-relays.mjs` 測寫入）；校園網路、手機飛航重連只能實機
- **麥克風、觸控手感、喇叭、投影全螢幕**：只能實機，走 `/qa-test`（`docs/qa/cases/`）
- **本機 dev server**：使用者的 3100 那台與 agent 的 3199 那台要分開 `NEXT_DIST_DIR`；同時只開一台 agent server

## 驗證方式

改完要證明行為時用 `.factory/verify`（子指令與 exit code 見檔頭）；功能與 sub-feature 清單在 `.factory/features/README.md`。

- **smoke**：`.factory/verify`（launch dev → doctor → `drive home` → cleanup）。約 1.5 分鐘，第一次冷編譯會再久一點
- **單一功能**：`.factory/verify launch` 之後跑 `.factory/verify drive <feature> [sub]`，證據路徑印在最後一行；先看裡面的 `<route>.png`，失敗時看 `pw-<sub>/*/trace.zip`
- **看狀態**：`.factory/verify doctor`；收尾用 `.factory/verify cleanup`（只停自己啟動的 server，證據會留著）
- **3D 單元**：`.factory/verify launch prod`（先 `next build` 到自己的 distDir）
- 改了規則、資料、解析的邏輯，寫單元測試；`verify drive` 證明的是使用者路徑

| surface | harness | 狀態 |
|---|---|---|
| 網站 | 這個 worktree 自己的 `next dev`（port 3200–3299）＋ repo 的 Playwright spec（`E2E_REUSE_SERVER`、`--trace on`）＋ `playwright screenshot` | ✅ 5 個功能、14 個 sub（`home`／`draw`／`clock`／`multiplication`／`quiz`） |
| PWA 離線 | `launch prod` | 已建檔，沒有在 brigade 跑過 journey |
| 分享連結 API | 攔截 `/api/share/*`（`quiz share-open`） | 只驗 client 端；真的 `POST` 會寫進資料庫與正式 Redis，不放進 drive |
| 計分板搶答 | `LIVE_WEBRTC=1 pnpm test:e2e e2e/scoreboard-live.spec.ts` | 不在 map 裡：要連公開 relay，結果看 relay 狀況 |
| 麥克風、觸控、音效、投影 | — | verified-unreachable：要實機，走 `/qa-test`（`docs/testing.md` 第三欄） |

**替身清單**（這些步驟在真實目標跑過之前都算未驗證）：

- headless Chromium 代替真實瀏覽器：沒有 GPU 合成、沒有中文語音（領地戰的 journey 關掉了 `speechSynthesis`）、沒有真的觸控
- `next dev` 代替正式部署：沒有 Vercel CDN 快取、沒有 service worker（只有 `launch prod` 才有）、Sentry environment 是 `e2e`
- 分享連結的 API 用攔截代替：預覽 UI 驗過了，資料庫讀寫靠 `lib/shares.test.ts`、舊短連結靠 `lib/short-link.test.ts`
- `Math.random` 固定（multiplication `finish`）：題序可以重現，但紙屑會疊成一片

**隔離**：每個 worktree 用自己的 port（`3200 + 路徑雜湊 % 100`）、distDir（`.next-brigade-<n>`）、state（`$TMPDIR/teachbox100-brigade-<key>/`）。
port 被別人佔用時，`launch` 回 exit 2，不會去搶。使用者 3100 那台不碰，也不 `pkill`。
`next dev` 會把自己的 distDir 寫進 `tsconfig.json`；`launch` 先備份一份，`cleanup` 時如果差異只有那一行就還原，其他差異留給人處理。

**證據先寫到 repo 外、跑完才搬進 `.factory/evidence/`**：直接寫進 repo 會讓 `next dev` 重新編譯，跑到一半的頁面整頁重載、不 hydrate，造成假紅。

## Job

`/factory new <想做的事>` 開 job，每個 job 一個 worktree 與分支 `factory/<id>`；新 worktree 的準備在 `.factory/worktree-setup`。
job 從 `origin/dev` 開工，PR 也開回 `dev`（`config.json` 的 `base_branch`）；`dev` 測過沒問題，使用者再把它 merge 進 `main`，推 `main` 就是部署正式站（Doors 1）。
`finish` 是 `pr`：factory 不自動 merge，`job approve` 才推分支、開 PR，merge 由使用者做。
lights-out（無人值守）還沒接。

## Eval

題目在 `.factory/evals/cases/`（三題：`shared-bank-same-name` 純邏輯、`share-link-speech-prefs` 與 `zhuyin-toggle-scope` 瀏覽器），每次的候選回覆在 `runs/`，分數在 `results.tsv`。
成功＝客觀判準 pass 且裁判分數 ≥ 7。還沒解的缺口在 `.factory/patterns.md`。

重跑：`/factory-4-eval` 的 rerun 模式。候選是 clone 裡獨立的 `claude -p`（不是 subagent），裁判是 `~/agent-kit/brigade/bin/brigade-model JUDGE`。
`results.tsv` 現有的列是 `codex gpt-6.1-sol` 評的，裁判已經換了，下一次 rerun 是新的基準線，不要拿來跟舊列比。
