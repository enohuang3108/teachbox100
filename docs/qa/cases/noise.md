# 噪音計（/noise）

## NOISE-001 拒絕麥克風時給提示
- smoke: True
- viewport: desktop, mobile
- auto: e2e/instant-tools.spec.ts
- 前置: 清掉 localStorage
- 步驟:
  1. 開 /noise
  2. 按「開始」並拒絕麥克風
- 預期: 出現「瀏覽器擋住了麥克風」提示
- issues: —

## NOISE-002 真實麥克風音量反應與釋放
- smoke: False
- viewport: desktop, mobile
- auto: manual —— `e2e/noise-stream.spec.ts` 已用合成音訊驗刻度升降與音軌停止；真實麥克風及指示燈需實機
- 前置: 清掉 localStorage
- 步驟:
  1. 按「開始」並允許
  2. 說話、安靜
  3. 離開頁面
- 預期: 刻度隨音量變化；離開後瀏覽器麥克風指示燈熄滅
- issues: —

## NOISE-003 權限詢問中離開頁面，麥克風會釋放
- smoke: false
- viewport: desktop, mobile
- auto: manual —— `e2e/noise-stream.spec.ts` 已驗延遲的 getUserMedia 回應在離頁後會停止音軌；系統權限視窗及真實指示燈需實機
- 前置: 清網站權限
- 步驟:
  1. 按「開始」，權限詢問出現時離開頁面
  2. 之後允許權限
- 預期: 瀏覽器麥克風指示燈不亮
- issues: —

## NOISE-004 設定頁先授權麥克風
- smoke: false
- viewport: desktop, mobile
- auto: e2e/noise-stream.spec.ts（真實權限視窗需實機）
- 前置: 清網站權限
- 步驟:
  1. 按「允許使用麥克風」並允許，發出聲音
  2. 按「開始」
- 預期: 授權後顯示「可以使用了」，柵欄跟著音量動、動物還不會來；按「開始」不再詢問權限
- issues: —
