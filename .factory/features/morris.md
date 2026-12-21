# 圈叉搶答

`/quiz/morris`：兩隊題目不同，同時作答，先答對的隊伍鎖住場面、在九宮格下一子，連成一線獲勝。答錯要冷卻。

## Sub-features

- `play`：兩隊準備、答對鎖場下棋、答錯冷卻（暫停時冷卻也停）、手動和局
- `win`：連成一線時畫出大圈叉並貼上獲勝紙膠帶

## How to get to it (user POV)

- 首頁目錄「全班一起玩」→「圈叉搶答」卡 → 進頁面就是設定卡（上方分頁「題庫／遊戲設定／輔助」）→「開始比賽」→ 兩隊各按準備

## Driving it with Playwright

Preconditions: baseline。spec 先把題庫寫進 localStorage 的 `morris-game`。

- `.factory/verify drive morris play`（關掉 WebGL，走平面棋盤）→ `[data-morris-ready-label]` 是「READY?」，準備後在 `[data-morris-grid]` 下棋，最後是和局
- `.factory/verify drive morris win` → 獲勝紙膠帶出現
- 截圖：`_quiz_morris.png`（設定頁）

## Gotchas

- 兩隊題目不同，所以這個遊戲不朗讀，也沒有朗讀設定
- 3D 棋盤（`components/morris/engine.js`）的格子是透明按鈕，引擎每幀把它們擺到投影後的位置；e2e 關掉 WebGL，3D 的點擊只能實機看
