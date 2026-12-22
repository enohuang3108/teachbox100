# 認識新臺幣（/coin/introduction）

## COININTRO-001 一進來就能點九種面額
- smoke: True
- viewport: desktop, mobile
- auto: e2e/coin-introduction.spec.ts
- 前置: 清掉 localStorage
- 步驟:
  1. 開 /coin/introduction
  2. 點一枚硬幣或一張鈔票，再按「背面」
  3. 用左右鍵或卡片上的箭頭換一種，按 Esc 關閉
- 預期: 城堡展示台上九種面額都在、沒有重複；點了鏡頭拉近並開說明卡，按「背面」那枚錢轉半圈換面；關閉後回到全景；無 console error
- issues: —

## COININTRO-002 頂列與樣式跟其他單元一致
- smoke: false
- viewport: desktop, mobile
- auto: manual —— 視覺比對
- 前置: COININTRO-001
- 步驟:
  1. 對照 /coin/value 的設定頁與首頁浮島
- 預期: 場景是同一個世界（配色跟著季節）、頂列一樣，右上有全螢幕鈕；說明卡用 design token，不用 bg-gradient/backdrop-blur
- issues: —
