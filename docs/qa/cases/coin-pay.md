# 付款（/coin/pay）

## COINPAY-001 設定頁 → 出第一題
- smoke: True
- viewport: desktop, mobile
- auto: e2e/game-template.spec.ts
- 前置: 清掉 localStorage
- 步驟:
  1. 開 /coin/pay
  2. 確認一進頁面就是設定頁：左邊 3D 場景、右邊設定卡（手機只有設定卡），頂列有「?」說明
  3. 按設定卡的「開始練習」
- 預期: 設定卡退場、頂列換成浮在場景上的圓鈕（左上離開；右邊全螢幕、說明、聲音、設定），出現第一題與作答區；沒有「重新開始」「暫停」；按離開要先確認，確認後回到設定頁；無 console error
- issues: —

## COINPAY-002 設定會記住、重整回設定頁
- smoke: False
- viewport: desktop, mobile
- auto: manual —— 待寫進 e2e
- 前置: 清掉 localStorage
- 步驟:
  1. 開 /coin/pay → 改一個設定值 → 開始練習
  2. 重新整理
- 預期: 重整後回到設定頁，設定卡仍是剛才改過的值
- issues: —

## COINPAY-003 畫不出 3D 時照樣能付
- smoke: false
- viewport: desktop, mobile
- auto: e2e/game-template.spec.ts（`openSetup` 會關掉 WebGL，只驗到出題）
- 前置: 關掉瀏覽器的 WebGL
- 步驟:
  1. 開 /coin/pay → 開始練習
  2. 照價格放錢，按確定
- 預期: 場景換成平面的商品與付款盤，題目、金額與判定照常；沒有錯誤畫面
- issues: —
