# 音效的原始碼

每個 `.music.js` 是一個音效，用 [Walzer](https://github.com/DominikScholz/walzer)（commit `45fb9de`）算成音檔。整套都用 G 大調五聲音階，跟答對音（G4 B4 D5）同調。有些音色（木箱、木塊等）沒有內建，重做時要連網下載；來源是 VCSL，CC0 授權。

- 檔名是候選編號，例如 `territory-fall/2A.music.js`。`shared-tick`（倒數）和 `shared-tick-go`（開始）是一套，同一個編號一起用。名稱、長度上限、目標音量在 `index.json`；`picked` 是 `false` 的還沒選定，也還沒接進遊戲。
- 檔案由 Sound Studio（`~/side_project/sound-studio`）放進來，不要直接在這裡改。音檔、遊戲錄影和拍點也在那裡。

## 共用的聲音

每個單元都用同一個，`shared-` 開頭的就是。

| 什麼時候 | 用哪個 |
| --- | --- |
| 按鈕、準備好了 | `shared-press` |
| 倒數、開始 | `shared-tick`、`shared-tick-go` |
| 成功 | `shared-success` |
| 答對 | 遊戲現在的 uisfx `success`，不用換 |
| 答錯 | 遊戲現在的 uisfx `stop`，不用換 |

## 遊戲裡用到哪了

音檔在 `public/sounds/`，由 `lib/hooks/useSound.ts` 播。下表是換好的。聽過後決定沿用原本的，不用換：大富翁的擲骰子、進監獄、金錢進出、結算音樂，城堡戰的開砲、打中城堡、閃電蓄力、城堡倒塌，全線通車的砍樹，計分板的有人搶答。其他聲音先用舊的。

| 音檔 | 原始碼 |
| --- | --- |
| `press.mp3` | `shared-press` |
| `countdown.mp3`、`countdown-go.mp3` | `shared-tick`、`shared-tick-go` |
| `territory-victory.mp3`、`territory-tie.mp3` | 同名 |
| `monopoly-bgm.mp3`（循環，由 `components/molecules/UnitMusic.tsx` 播，每個單元共用） | `shared-bgm` |
| `monopoly-bonus.mp3`、`monopoly-drum.mp3`、`monopoly-victory.mp3` | 同名 |
| `gacha-turn.mp3`、`gacha-drop.mp3`、`gacha-open.mp3`（扭蛋機轉動、掉出來、打開） | 同名 |
| `wheel-win.mp3`（轉盤抽中） | 同名 |
| `wheel-spin.mp3`（轉盤轉動，照 4.2 秒減速做的，改 `SPIN_MS` 要重做） | 同名 |
| `ladder-turn.mp3`（爬格子輪到下一位）、`memory-flip.mp3`（翻牌）、`morris-place.mp3`（圈叉落棋）、`rail-track.mp3`（放鐵軌） | 同名 |
| `rail-depart.mp3`、`rail-connect.mp3`（火車開動、鐵路接通） | 同名 |
| `ladder-load-1.mp3`～`-6.mp3`、`ladder-launch.mp3`（彈珠進管子、發射） | 選的是試聽用的對照音，做法在 Sound Studio 的 `projects/teachbox100/references/ladder-src/`；進管子是把一句六個音切開 |
| `ladder-finish.mp3`（彈珠到底） | 同名 |
| `quest-slash.mp3`、`quest-smash.mp3`、`quest-meteor.mp3`、`quest-thunder.mp3`、`quest-hurt.mp3`（勇者大冒險：疾風斬、冰晶槍、火隕石、落雷擊、被打到，從出招響到打中） | 做法在 Sound Studio 的 `projects/teachbox100/references/quest-src/`；小怪出手快 0.27 秒，`quest-hurt-quick.mp3` 是切掉開頭的同一聲 |
| `rail-crash.mp3`（火車往前衝到倒地，照 `IMPACT_MS` 對好的） | 木琴加現成錄音混的，做法在 Sound Studio 的 `projects/teachbox100/references/rail-crash-src/` |
| `password-put.mp3`、`password-boom.mp3`（終極密碼石頭落進洞、時間到炸開） | 做法在 Sound Studio 的 `projects/teachbox100/references/password-src/`；從按下、引信開始燒那一刻算起 |
| `password-unlock.mp3`（終極密碼破解，一個檔就是完整的慶祝） | 同名 |
| `scoreboard-plus.mp3`、`scoreboard-minus.mp3`（計分板加分、扣分） | 同名 |
| `timer-ring.mp3`（計時器與考試時間到） | 同名 |

## 改一個音效

1. 照 Sound Studio 的 `AGENTS.md`「改一個現有的聲音」做出新候選，在它的網頁試聽、選用。
2. 在 Sound Studio 跑 `node bin/studio.js source teachbox100 --out ../teachbox100/scripts/sounds`，選好的會留下，其他的會清掉。
3. 跑 `node bin/studio.js export teachbox100`，把 `projects/teachbox100/export/` 的音檔照上表複製過來，並把 `useSound.ts` 的 `V` 加一。

Walzer 算出來的是原始音檔；修剪、限長、調音量是 Sound Studio 接著做的，所以要走它才會得到一樣的成品。
