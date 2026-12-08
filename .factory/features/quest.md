# 打怪闖關

`/quiz/quest`：答對扣怪物的血、答錯扣心。比賽是兩隊各打各的，先打完全部怪物獲勝；合作是兩隊共用心，扣光就失敗。

## Sub-features

- `versus`：比賽模式，答對進下一關、答錯扣心，先打完 3 隻怪物的隊伍獲勝
- `coop`：合作模式，兩隊各答錯一題把 2 顆心扣光，闖關失敗

## How to get to it (user POV)

- 首頁目錄「全班一起玩」→「打怪闖關」卡 →「開始使用」→「下一步」兩次 →「開始比賽」（合作模式是「開始闖關」）→ 兩隊各按準備

## Driving it with Playwright

Preconditions: baseline。spec 先把題庫、3 隻怪物、2 顆心寫進 localStorage，音效關閉。

- `.factory/verify drive quest versus` → `[data-quest-lane="red"]` 含「第 2 / 3 關」；`img「藍隊剩下的心 1 顆」`；`[data-quest-result="red"]` 是「紅隊 獲勝！」
- `.factory/verify drive quest coop` → `img「兩隊剩下的心 1 顆」`，接著 `[data-quest-result="lose"]` 是「闖關失敗」
- 截圖：`_quiz_quest.png`（介紹頁）

## Gotchas

- 題數要夠打完怪物並容許答錯（3 隻怪物、2 顆心至少 7 題），不夠時開始鈕不能按
- 扣血與怪物反擊有動畫，按鈕要等可以按了再點下一題
