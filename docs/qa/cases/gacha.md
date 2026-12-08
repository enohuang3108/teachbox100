# 扭蛋機（/draw/gacha）

## GACHA-001 以名單開始，3D 扭蛋機就位
- smoke: True
- viewport: desktop, mobile
- auto: e2e/setup-and-start.spec.ts
- 前置: 清掉 localStorage
- 步驟:
  1. 開 /draw/gacha
  2. 設定卡名單輸入 小明、小華 → 開始
- 預期: 機器裡有兩顆扭蛋；按「顯示記錄」看到還剩 2 / 2 顆
- issues: —

## GACHA-002 轉一顆、打開、抽完、全部放回
- smoke: False
- viewport: desktop, mobile
- auto: e2e/gacha.spec.ts
- 前置: GACHA-001 開局
- 步驟:
  1. 轉扭蛋 → 打開 → 繼續抽，抽到沒有
  2. 全部放回
- 預期: 每次揭曉的名字不重複，抽完顯示「都抽完了」，放回後數量復原
- issues: —

## GACHA-003 長時間抽取的流暢度
- smoke: False
- viewport: desktop, mobile
- auto: manual —— 物理與動畫手感
- 前置: 名單 30 人開局
- 步驟:
  1. 連續抽 15 顆
- 預期: 扭蛋堆疊不穿出玻璃，轉動與揭曉動畫不卡頓
- issues: —

## GACHA-005 分享名單設定
- smoke: false
- viewport: desktop, mobile
- auto: manual —— `lib/share/units.test.ts` 保護編解碼，跨分頁套用設定尚無瀏覽器斷言
- 前置: 清掉 localStorage
- 步驟:
  1. 輸入兩個不同名字，在設定卡按「分享設定」並複製完整連結
  2. 用新分頁開完整連結
- 預期: 設定自動打開並帶入相同名單；顯示載入提示，網址 hash 被清掉
- issues: —
