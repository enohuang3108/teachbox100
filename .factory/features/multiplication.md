# 九九乘法

`/multiplication`：選段數與題數後四選一作答，全部出完才重新洗牌。題目用牧場裡的羊排出來：a × b 是每排 a 隻、有 b 排，
數字寫在圍欄的木牌上，不出現答案；「顯示排列圖」關掉時羊散開吃草。結算時分數從 0 跳到答對題數，並依得分貼上鼓勵紙膠帶；
答對八成以上撒紙屑。作答紀錄保留，窄螢幕不遮住分數。

## Sub-features

- `start`：設定卡按「開始練習」，出現第一題、四個答案與排列圖；練習中可以關掉排列圖，題目不變
- `finish`：10 題答錯 1 題，結算顯示 9/10、「好厲害！」，作答紀錄完整且不遮住分數
- `perfect`：全對時顯示滿分貼紙與紙屑畫布

## How to get to it (user POV)

- 首頁目錄切到「自己練習」→「九九乘法練習」卡 → 設定卡「範圍」選段數、「題數」選幾題 →「開始練習」

## Driving it with Playwright

Preconditions: baseline，關掉 WebGL（`e2e/open-setup.ts`）：場景換成平面圓點，題目與判定照常。`finish` 固定 `Math.random` 讓題目可重現。

- `.factory/verify drive multiplication start` → 「第 1 / 20 題・答對 0」（預設 20 題）、4 個選項按鈕與 `img「排列圖：每排 N 隻羊，有 N 排」`；關掉「顯示排列圖」後排列圖消失
- `.factory/verify drive multiplication finish` → `.cheer-pop` 含 `9/10`、「再練一輪」出現、`complementary「作答紀錄」` 有 10 筆
- `.factory/verify drive multiplication perfect` → 滿分貼紙與 confetti canvas 出現
- 截圖：`_multiplication.png`

## Gotchas

- 選項按鈕的文字前面有 A–D，抓數字要用可及名稱（`getByRole("button", { name: "42", exact: true })`），不能比對 `textContent`
- 作答中的紀錄是題目框上緣的一排點（按鈕「作答紀錄」），結算才有 `complementary「作答紀錄」`
- 答錯那題會停 1.2 秒才換下一題
- 牧場在 `components/multiplication/place.js`；答對 0.6 秒後就換題，羊的跳躍要在這之前落地
- `finish` 要一題一題點完 10 題，機器負載高時跑了 2.4 分鐘；超時就設 `BRIGADE_TIMEOUT_MS=120000`，或改用 `launch prod`
- 固定 `Math.random` 會讓紙屑疊成一片，截圖看起來像沒噴，這是假象
- 跳分的滴答音效與勝利音效屬於真機驗收
