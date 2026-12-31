# 首頁與分類頁（/、/draw、/coin）

## HOME-001 首頁目錄與分類頁入口
- smoke: True
- viewport: desktop, mobile
- auto: e2e/home.spec.ts
- 前置: 清掉 localStorage
- 步驟:
  1. 開 /，按標題下面的「找教具」，直接跳到最下面、列出 24 個單元（右上角那顆也一樣）；選「遊戲」＋「單人」只剩三個、標題旁寫「3 個」，再按「比賽」換成四個、人數回到不限，按「清除」回到 24 個
  2. 回到頂端，一路捲到最下面，火車到終點後看到同一份「找教具」，沒有方塊飛出來
  3. 選「教學」再點最下面的「認識金錢」，按上一頁要停在原位、還是選著「教學」；回首頁點開場的「抽籤」
- 預期: 三欄各 8 個、圖都有載入；/draw 列 5 個、/coin 列 6 個單元
- issues: —

## HOME-002 每個單元頁都打得開
- smoke: True
- viewport: desktop, mobile
- auto: manual —— 導航逐頁在 dev server 首次編譯太慢，e2e 刻意不做（見 home.spec.ts 註解）
- 前置: 清掉 localStorage
- 步驟:
  1. 依序開 app/pages.config.ts 所有 path
- 預期: 每頁 200、有麵包屑與 h1、無 console error
- issues: —

## HOME-003 上一頁還原捲動位置
- smoke: False
- viewport: desktop, mobile
- auto: manual —— 捲動與動畫觀感
- 前置: 清掉 localStorage
- 步驟:
  1. 開 /，往下捲到目錄
  2. 點一張單元卡
  3. 按瀏覽器上一頁
- 預期: 回到剛才的捲動位置，3D 載好前後畫面不跳
- issues: —

## HOME-004 介紹頁 JS 還沒載完就點開始
- smoke: false
- viewport: desktop, mobile
- auto: e2e/slow-load.spec.ts
- 前置: 清快取、慢速網路
- 步驟:
  1. 開任一介紹頁，一出現按鈕就點「開始練習／開始使用」
- 預期: 點擊不被吞掉：設定 Dialog 會開，或按鈕在可用前呈 disabled
- issues: —

## HOME-005 分享代碼預覽與錯誤處理
- smoke: true
- viewport: desktop, mobile
- auto: e2e/open-share-link.spec.ts
- 前置: 全新瀏覽器，測試回應以攔截方式控制（不代表正式站分享連結服務通過）
- 步驟:
  1. 開使用分享連結，輸入不足八碼、完整網址、s/代碼
  2. 舊查詢尚未完成時換成新代碼，再讓舊回應返回
  3. 輸入大小寫不同的不存在代碼及服務錯誤代碼
- 預期: 不足八碼不能開啟且不查詢；成功時顯示遊戲與題庫，保留代碼大小寫；舊回應不覆蓋新預覽；不存在及服務錯誤有提示且不能開啟
- issues: —
