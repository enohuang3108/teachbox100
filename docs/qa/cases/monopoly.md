# 大富翁（/monopoly）

## MONO-001 設定頁 → 第一位玩家回合 → 遊戲中開設定
- smoke: True
- viewport: desktop, mobile
- auto: e2e/setup-and-start.spec.ts
- 前置: 清掉 localStorage
- 步驟:
  1. 開 /monopoly
  2. 設定卡上按「開始遊戲」
  3. 按頂列「設定」，改名字後繼續；再開一次改骰子數，按「不改了，繼續」
  4. 重新整理
- 預期: 左邊是 3D 島上的棋盤；按開始後中央的佈景沉下去、鏡頭拉正，同一盤接著玩；設定開著時倒數停住；只改名字可以繼續，改規則才要重新開始；重新整理接著玩
- issues: —

## MONO-002 差異化出題：不同玩家拿到對應難度題目
- smoke: False
- viewport: desktop, mobile
- auto: manual —— 待確認設定 UI 後寫 e2e
- 前置: 清掉 localStorage
- 步驟:
  1. 設定兩位玩家不同難度
  2. 各擲一次骰子到題目格
- 預期: 各自題目符合設定難度
- issues: —

## MONO-003 完整多人回合與全螢幕
- smoke: False
- viewport: desktop
- auto: manual —— 投影、多回合流程
- 前置: MONO-001 開局
- 步驟:
  1. 全螢幕
  2. 三位玩家各走兩輪
- 預期: 輪到誰清楚、棋子走完才換人，無卡死
- issues: —

## MONO-004 手機棋盤不被玩家卡與擲骰鈕蓋住
- smoke: false
- viewport: mobile
- auto: manual —— 視覺
- 前置: MONO-001 開局
- 步驟:
  1. 390×844 看主畫面
- 預期: 棋盤轉成直的（起點在左下角），棋盤格文字完整，玩家卡與擲骰子鈕不壓在棋盤上，骰子在畫面內
- issues: —

## MONO-005 頂列操作順序與重新開始
- smoke: false
- viewport: desktop, mobile
- auto: manual —— 視覺
- 前置: MONO-001 開局
- 步驟:
  1. 看頂列鈕，按「重新開始」並確認
- 預期: 頂列是重新開始 → 結束遊戲 → 設定 → 音量設定 → 全螢幕；確認重新開始後用同樣的設定從頭玩；全螢幕時棋盤上方看得到倒數或目標金額
- issues: —

## MONO-006 分享遊戲設定
- smoke: false
- viewport: desktop, mobile
- auto: e2e/shared-setup.spec.ts, lib/share/units.test.ts
- 前置: 清掉 localStorage
- 步驟:
  1. 修改玩家名稱與規則，在設定卡複製完整分享連結
  2. 用新分頁開連結
- 預期: 設定自動打開並帶入玩家與規則；顯示載入提示，網址 hash 被清掉
- issues: —

## MONO-007 3D 島上的棋盤與平面備援
- smoke: false
- viewport: desktop, mobile
- auto: e2e/monopoly-island.spec.ts
- 前置: 清掉 localStorage
- 步驟:
  1. 開局、擲一次骰子
  2. 讓 WebGL context 掉線
- 預期: 棋子走到新的格子；掉線後換成平面棋盤，局面不變
- issues: —
