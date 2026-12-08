# 城堡戰

`/quiz/cannon`：兩隊同時各答各的題，答對就開砲扣對方城堡一格耐久，先打垮對方的隊伍獲勝。答錯砲台卡住幾秒。

## Sub-features

- `play`：選耐久、兩隊準備、答對扣對方耐久、答錯卡砲台、結束看結果、再玩一次
- `settings`：比賽中只改輔助就接著玩，改規則要重新開始，反悔回到原本那一局

## How to get to it (user POV)

- 首頁城堡戰那座島，或目錄「全班一起玩」→「城堡戰」卡
- 進頁面就是設定卡，上方分頁「題庫／遊戲設定／輔助」→「開始比賽」→ 兩隊各按準備

## Driving it with Playwright

Preconditions: baseline。spec 先把 12 題的題庫寫進 localStorage，並關掉 WebGL。

- `.factory/verify drive cannon play` → `img「藍隊城堡耐久 4 / 5」`；`[data-cannon-lane="blue"]` 含「砲台卡住了」；`[data-quest-result="red"]` 是「紅隊 獲勝！」
- `.factory/verify drive cannon settings` →「繼續比賽」「不改了，繼續」後耐久都停在 7 / 8，「重新開始」後變 5 / 5
- 截圖：`_quiz_cannon.png`（設定卡）

## Gotchas

- 按下還不算作答，在按鈕上放開才算；滑出去放開是取消
- 題庫的選擇與是非題不到 6 題，「開始比賽」不能按，這是規則
- journey 跑的是沒有 3D 的版本，`run.mp4` 看不到島與砲擊動畫；改 3D 演出要另外開瀏覽器看（真 GPU）
