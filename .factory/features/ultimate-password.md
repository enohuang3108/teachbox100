# 終極密碼

`/ultimate-password`：全班答題，答對就猜一個數字縮小範圍，猜中密碼結束。重新整理會接著玩，關閉分頁才清空局面。

## Sub-features

- `play`：選題庫與難度 → 答題 → 猜數字縮小範圍 → 猜中顯示「破解成功！」
- `resume`：重新整理後密碼與範圍都還在

## How to get to it (user POV)

- 首頁目錄「全班一起玩」→「終極密碼」卡 → 進頁面就是設定卡（上方分頁「題庫／遊戲設定／輔助」）→「開始遊戲」

## Driving it with Playwright

Preconditions: baseline。

- `.factory/verify drive ultimate-password play` → `status` 顯示「答對了！正確答案：…」；`slider「選擇數字」` →「確認密碼」後顯示新的「目前密碼範圍」
- `.factory/verify drive ultimate-password resume` → 重新整理後範圍相同
- 截圖：`_ultimate-password.png`（設定頁）

## Gotchas

- 有開朗讀時，題目唸完才能作答；headless 沒有中文語音，聽起來的效果屬於真機驗收
