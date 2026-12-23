# 從零做一個 3D 單元

新單元直接寫自己的引擎，沒有 three.js 版、不用匯出。`template/` 是最小的完整單元：一塊地、一個會跳的方塊、會讓開設定卡的鏡頭、靜止時不重畫。

先選場景怎麼寫，三種只選一種：

| 場景 | 寫法 | 照誰做 |
|---|---|---|
| 積木、方塊、圓柱這類形狀 | 這份範本：`lib/gl/shapes.ts` 在 worker 裡做，沒有場景檔 | `components/rail-rush-lite/` |
| 跟首頁同一個世界（樹、石、人、羊） | 教學單元的做法，場景用 three.js 的寫法寫一次。改讀 `../SKILL.md` 的「教學單元」，不用往下看 | `components/clock-lite/` |
| Blender、AI 生成的模型 | 需要場景檔：先做只在開發時存在的 `/three/<單元>`，再照 `../SKILL.md` 的「把一個單元搬過去」 | `components/quest-lite/` |

## 步驟

1. **放進範本。** 換掉第一行的四個名字，在 repo 根目錄跑：

   ```bash
   unit=my-unit camel=myUnit Pascal=MyUnit title=我的單元 route=my-unit
   T=.agents/skills/whiteboard-perf/new-unit/template
   mkdir -p "components/$unit-lite/generated" "app/$route"
   fill() { sed -e "s/__unit__/$unit/g" -e "s/__camel__/$camel/g" -e "s/__Pascal__/$Pascal/g" -e "s/__title__/$title/g" "$1" > "$2"; }
   fill "$T/unit.ts" "components/$unit-lite/unit.ts"
   fill "$T/worker.ts" "components/$unit-lite/worker.ts"
   fill "$T/__Pascal__Lite.tsx" "components/$unit-lite/${Pascal}Lite.tsx"
   fill "$T/page.tsx" "app/$route/page.tsx"
   ```

   → `grep -rn "__" components/$unit-lite app/$route` 沒有剩下的範本名字。

2. **登記。** `lib/gl/lite-units.json` 加一列 `"my-unit": { "path": "/my-unit", "scene": false }`（有設定頁再加 `"setup": true`；沒有 three.js 版就不寫 `three`）。`lib/gl/lite-units.ts` 加兩個 import、`UNITS` 與 `WORKERS` 各一個，滑到連結的預熱才會有它。

3. **打包。** 每個單元的啟動程式都內嵌整份 json，所以全部重包：

   ```bash
   node -p "Object.keys(require('./lib/gl/lite-units.json')).join('\n')" | xargs -P 6 -n 1 node scripts/launcher/build-worker.mjs
   ```

   → `pnpm test lib/gl/lite-units.test.ts` 綠、`pnpm exec tsc --noEmit` 乾淨。之後改 `worker.ts` 只要重包自己；改 `lib/gl/` 要全部重包。

4. **確認 3D 真的有畫。** 開頁面，console 打 `__engines["my-unit"].drawn` 是 `true`、按「跳一下」黃方塊會跳、綠地上有影子。`drawn` 是 `true` 但一片黑也算沒過（測試看不出來），要自己看畫面。`drawn` 是 `false` 時看 console 有沒有「（自己的引擎）沒有啟動」。

5. **做成單元頁。** 註冊、版型、設定卡、SEO 照 `unit-page` skill。頁面主體寫成 `components/<單元>/<Unit>Page.tsx`，用 props 收 `Scene` 與 `canvas`（範例 `components/morris/MorrisPage.tsx`），再做：
   - `insets` 用 `useInsets()` 量，鏡頭才會讓開設定卡與題目框。
   - `onFail` 換成平面版：拿不到 WebGL2 的瀏覽器也要能玩完一局。
   - 規則與回合狀態放 `lib/<單元>/`，不進 worker。

6. **做場景。** 換掉 `worker.ts` 的兩個方塊。會動的東西走 `tweens`；一直在動的場景拿掉「沒有東西在動就不畫」那一行。
   → 一格的繪製次數（`stats` 訊息的 `draws`）在 100 以內，多的用 `instances` 或 `lib/gl/pool.ts` 合併。

7. **測試。** `e2e/lite-units.spec.ts` 會自動多一個「用自己的引擎、不下載 three.js」。自己的 spec 用 `openScene` 走 3D，另加一個 `withoutScene` 的平面版測試。`.factory/test` 補 `components/<單元>-lite/*` 那一列。

8. **量速度。** 照 `../SKILL.md` 的「量測」，正式版、HTTP/2、`?slow=4`，至少 8 次。
   → 3D < 0.5 秒（教學單元 < 0.4），4 Mbps 的文字沒有比別的單元晚，數字寫進 `docs/seo/history.md`。超過就先看 `__engines[…].marks` 卡在哪一段。

## 從零寫時最容易踩的

- 第一格要的東西都從啟動程式拿（`unit.ts` 的 `init`），不等 React。兩邊要用同一份隨機結果時照鋪軌大作戰的 `firstMap`。
- 整個場景只用 Lambert、沒有任何三色平塗（toon）時會全黑：要 `renderer.setScenic`，或留一個 toon 的東西。
- 顏色都經過 `linear("#…")`；直接寫 0–1 的數字會太亮。
- `unit.ts` 的 `view` 與畫布的 `className` 對不上時，第一格的大小會錯，React 接手時跳一下。
- 每格都設 `dirty` 或呼叫 `invalidateShadow` 會讓影子每格重畫，繪製次數變兩倍。
- 其他的坑都在 `../SKILL.md` 的「坑」，卡住時先搜那裡。
