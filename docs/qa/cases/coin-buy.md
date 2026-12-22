# 購物（/coin/buy）

## COINBUY-001 設定頁 → 出第一題
- smoke: True
- viewport: desktop, mobile
- auto: e2e/game-template.spec.ts
- 前置: 清掉 localStorage
- 步驟:
  1. 開 /coin/buy
  2. 確認一進頁面就是設定頁：左邊 3D 場景、右邊設定卡（手機只有設定卡），頂列有「?」說明
  3. 按設定卡的「開始練習」
- 預期: 設定卡退場、頂列換成浮在場景上的圓鈕（左上離開；右邊全螢幕、說明、聲音、設定），出現第一題與作答區；沒有「重新開始」「暫停」；按離開要先確認，確認後回到設定頁；無 console error
- issues: —

## COINBUY-002 設定會記住、重整回設定頁
- smoke: False
- viewport: desktop, mobile
- auto: manual —— 待寫進 e2e
- 前置: 清掉 localStorage
- 步驟:
  1. 開 /coin/buy → 改一個設定值 → 開始練習
  2. 重新整理
- 預期: 重整後回到設定頁，設定卡仍是剛才改過的值
- issues: —

## COINBUY-003 桌機拖放、手機點選商品到購物車
- smoke: False
- viewport: desktop, mobile
- auto: e2e/coin-buy-cart.spec.ts
- 前置: 進入作答
- 步驟:
  1. 桌機把一個商品拖進購物車；手機點選商品
  2. 付款
- 預期: 兩種操作都把商品放進購物車，金額加總正確；手機畫面明示可點選，不要求觸控 HTML 拖放
- issues: —

## COINBUY-004 畫不出 3D 時照樣能買
- smoke: false
- viewport: desktop, mobile
- auto: e2e/coin-buy-cart.spec.ts（`openSetup` 會關掉 WebGL）
- 前置: 關掉瀏覽器的 WebGL
- 步驟:
  1. 開 /coin/buy → 開始練習
  2. 挑商品、付剛好的錢
- 預期: 場景換成平面的商品架、籃子與付款盤，題目、金額與判定照常；沒有錯誤畫面
- issues: —
