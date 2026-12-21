# 勇者大冒險

`/quiz/quest`：單人闖關。沿著浮島小路挑戰 3 關或 6 關（每關一隻小怪，每隻 2 滴血），最後挑戰山岳巨人（3 顆護盾＋3 滴核心）。每一題先選招式。疾風斬、冰晶槍出簡單或普通題，攻擊力 1，冷卻 1 回合。火隕石、落雷擊出困難題，攻擊力 2，冷卻 2 回合。答錯扣一顆心。雙人與全班之後再做。

## Sub-features

- `play`：答對扣血、打倒小怪往前走，答錯扣心，心扣光闖關失敗、從這一隻再挑戰
- `boss`：山岳巨人先破護盾再打核心，打光闖關成功

## How to get to it (user POV)

- 首頁目錄「全班一起玩」→「勇者大冒險」卡 → 進頁面就是設定卡，上方分頁「題庫／遊戲設定／輔助」→「開始闖關」→ 巡覽山谷，按「開始挑戰」才回到車站出發
- 遊戲中按右邊的設定圓鈕：改了題庫或規則才出現「重新開始／不改了，繼續」

## Driving it with Playwright

Preconditions: baseline。spec 先把題庫（基本流程只有簡單題，交替選疾風斬與冰晶槍）、3 關、3 顆心寫進 localStorage，音效關閉。Boss 流程從遊戲設定改選 6 關，第二關在木橋遇到綿羊怪。

- `.factory/verify drive quest play` → 題目框上緣「木柴蟹・剩 1 顆心」；題目框左上 `img「剩 2 顆心」`；心扣光後 `[data-quest-result="lose"]` 是「闖關失敗」，按「從這一隻再挑戰」心補滿
- `.factory/verify drive quest boss` → 走到山岳巨人時題目框右上顯示「山岳巨人・護盾 3 顆」的水晶圖示，打光核心後 `[data-quest-result="win"]` 是「闖關成功！」
- 截圖：`_quiz_quest.png`（設定卡）

## Gotchas

- 正式畫面是 3D 浮島（`components/quest/engine.js`，角色模型在 `components/quest/guardians.js`）；e2e 與基準線都關掉 WebGL，設定頁顯示靜態山谷，遊玩時怪物名字與血量仍在
- 過關要等石像崩塌約 3.6 秒才貼「闖關成功！」，斷言要給夠時間
- 局面存在 sessionStorage（`quest-progress`），重新整理會接著打
