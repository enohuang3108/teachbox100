# 打怪闖關

`/quiz/quest`：答對扣怪物的血、答錯扣心。比賽是兩隊各打各的，先打完全部怪物獲勝；合作是兩隊共用心，扣光就失敗。

## Sub-features

- `versus`：比賽模式，答對進下一關、答錯扣心，先打完 3 隻怪物的隊伍獲勝
- `coop`：合作模式，兩隊各答錯一題把 2 顆心扣光，闖關失敗

## How to get to it (user POV)

- 首頁目錄「全班一起玩」→「打怪闖關」卡 → 進頁面就是設定卡，上方分頁「題庫／遊戲設定／輔助」→「開始比賽」（合作模式是「開始闖關」）→ 兩隊各按準備
- 遊戲中按頂列設定：倒數與冷卻停住；改了題庫或規則才出現「重新開始／不改了，繼續」

## Driving it with Playwright

Preconditions: baseline。spec 先把題庫、3 隻怪物、2 顆心寫進 localStorage，音效關閉。

- `.factory/verify drive quest versus` → `[data-quest-lane="red"]` 含「第 2 / 3 關」；`img「藍隊剩下的心 1 顆」`；`[data-quest-result="red"]` 是「紅隊 獲勝！」
- `.factory/verify drive quest coop` → `img「兩隊剩下的心 1 顆」`，接著 `[data-quest-result="lose"]` 是「闖關失敗」
- 截圖：`_quiz_quest.png`（設定卡）

## Gotchas

- 正式畫面是 3D 浮島（`components/quest/engine.js`、`models.js`）；e2e 與基準線都關掉 WebGL，走的是平面走廊備援
- 平面走廊的巡禮一直往前走、怪物會眨眼，截圖要模擬減少動態並遮掉怪物

- 題數要夠打完怪物並容許答錯（3 隻怪物、2 顆心至少 7 題），不夠時開始鈕不能按
- 扣血與怪物反擊有動畫，按鈕要等可以按了再點下一題
