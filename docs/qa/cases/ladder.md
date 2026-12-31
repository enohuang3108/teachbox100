# 爬格子（/draw/ladder）

## LADD-001 自訂結果與全部揭曉
- smoke: true
- viewport: desktop, mobile
- auto: e2e/ladder.spec.ts
- 前置: 清掉 localStorage
- 步驟:
  1. 輸入三人名單，結果先填兩個，再補為三個並開始；彈珠進管子後第一位出場亮名字，收掉才能發射
  2. 按爬下一位，再按同時進行；結果清單出現後點小華那一行
- 預期: 結果數不足有提示；彈珠一顆一顆進管子；木牌先是「？」，球碰到哪塊就翻開哪塊；清單每人對到不同結果；點一行後高亮那個人的路線
- issues: —

## LADD-002 分組、拉彈簧與連按
- smoke: false
- viewport: desktop, mobile
- auto: e2e/ladder.spec.ts
- 前置: 清掉 localStorage
- 步驟:
  1. 七人分三組，同時進行
  2. 另開一局，輕輕拉彈簧再放開，再拉到底放開
  3. 另開三人局，連按三次爬下一位
- 預期: 各組人數為 2、2、3；輕拉不發射、拉到底只發射一顆；連按不打斷已出發的彈珠
- issues: —

## LADD-003 二十人跟拍與音效
- smoke: false
- viewport: desktop, mobile
- auto: manual —— 需投影、實體觸控與喇叭確認跟拍速度、拉彈簧手感與音效
- 前置: 二十人名單
- 步驟:
  1. 開始並切全螢幕，拉彈簧發射一位，從後排看鏡頭跟著彈珠
  2. 按同時進行，等結果清單跳完
- 預期: 彈珠一直在畫面裡、鏡頭不會晃到頭暈、最後拉回整台；清單看得清楚，揭曉聲音正常
- issues: —
