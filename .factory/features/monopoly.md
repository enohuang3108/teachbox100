# 教學大富翁

`/monopoly`：2 到多位玩家輪流擲骰走 34 格，停在題目格就答題。棋盤在 3D 島上；沒有 WebGL 或顯示卡收走時換成平面棋盤，同一局接著玩。

## Sub-features

- `island`：3D 島上開局、擲骰、棋子走到新的格子；WebGL 中斷後換平面棋盤接著玩
- `settings`：設定頁直接開局，遊戲中開設定會停錶，改規則才要重新開始

## How to get to it (user POV)

- 首頁大富翁那座島，或目錄「全班一起玩」→「教學大富翁」卡
- 進頁面就是設定卡 →「開始遊戲」→「擲骰子」

## Driving it with Playwright

Preconditions: baseline。`island` 用 `.factory/verify launch prod`，Mac 上開真 GPU；`settings` 關掉 WebGL。

- `.factory/verify drive monopoly island` → `list「玩家位置」` 第一項從「玩家1在起點」變成別格；WebGL 中斷後出現 `img「馬祖藍眼淚」`
- `.factory/verify drive monopoly settings` → 開設定期間時間不動，改規則才出現重新開始
- 截圖：`_monopoly.png`

## Gotchas

- 棋盤是畫布，棋子在哪只能讀「玩家位置」清單；平面棋盤沒有這份清單
- 棋子還在走的時候，目前玩家可能已經換下一位，不要用它判斷動畫結束
- 鏡頭到位之前「擲骰子」點不到
- 改棋盤的呈現要兩種都看：3D 島與平面棋盤
