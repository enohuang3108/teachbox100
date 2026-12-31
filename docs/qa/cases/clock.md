# 學習讀時鐘（/clock/current-time）

## CLOCK-001 設定頁 → 出第一題
- smoke: True
- viewport: desktop, mobile
- auto: e2e/game-template.spec.ts
- 前置: 清掉 localStorage
- 步驟:
  1. 開 /clock/current-time
  2. 確認一進頁面就是設定頁：左邊 3D 場景、右邊設定卡（手機只有設定卡），頂列有「?」說明
  3. 按設定卡的「開始練習」
- 預期: 設定卡退場、頂列換成浮在場景上的圓鈕（左上離開；右邊全螢幕、說明、聲音、設定），出現第一題與作答區；沒有「重新開始」「暫停」；按離開要先確認，確認後回到設定頁；無 console error
- issues: —

## CLOCK-002 設定會記住、重整回設定頁
- smoke: False
- viewport: desktop, mobile
- auto: manual —— 待寫進 e2e
- 前置: 清掉 localStorage
- 步驟:
  1. 開 /clock/current-time → 改一個設定值 → 開始練習
  2. 重新整理
- 預期: 重整後回到設定頁，設定卡仍是剛才改過的值
- issues: 2026-09-17 fail：24 小時制與滑桿開關是 useState 沒記住

## CLOCK-003 老師使用滑桿設定題目時間
- smoke: false
- viewport: desktop, mobile
- auto: manual —— `e2e/clock-drag.spec.ts` 用鍵盤操作滑桿驗跨 12 點；真實手機滑桿手感仍需人工
- 前置: 進入作答
- 步驟:
  1. 用右下角直立滑桿改變時間，跨越 12 點時觀察時針跟著變動；鐘面唯讀
  2. 右側「時／分」調成同一個時間，按確定
- 預期: 滑桿改變分針、時針隨時間變化；滑桿改的是題目時間（給老師出題示範用，不會動到右側作答數字）；作答與指針一致時判定答對
- issues: 2026-09-17 曾誤判為 bug：拖曳本來就是老師設定題目用
