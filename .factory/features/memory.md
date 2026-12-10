# 翻牌配對

`/memory`：老師填 2 到 15 組配對（文字或圖片），全班翻兩張找同一組，全部配對完顯示結算。

## Sub-features

- `start`：用預設牌組開始，盤面 8 張牌，可以翻兩張
- `finish`：全部配對完顯示「全部配對完成！」，能再玩一次

## How to get to it (user POV)

- 首頁目錄「全班一起玩」→「翻牌配對」卡 →「開始使用」→「下一步」兩次 →「開始遊戲」
- 大量輸入：牌組那一步切到「批次輸入」分頁，一行一組

## Driving it with Playwright

Preconditions: baseline。

- `.factory/verify drive memory start` → 8 張 `button「蓋著的牌」`，每翻一張少一張
- `.factory/verify drive memory finish` →「全部配對完成！」出現，再玩一次後牌全部蓋回去
- 截圖：`_memory.png`（介紹頁）

## Gotchas

- 翻開的牌 accessible name 會變成卡面文字，`data-face-up`、`data-matched` 標示狀態
- 投影時牌有沒有鋪滿、卡背看不看得清楚屬於真機驗收
