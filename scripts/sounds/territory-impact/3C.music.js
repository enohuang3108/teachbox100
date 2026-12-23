import { note, rand, sound, song } from "walzerjs";
// 30 格，每格 0.1 秒。0、0.12、0.30 秒連三下，像打雷滾開；全部是真的錄音，沒有合成的雜訊
const hits = sound("[[bassDrum,snareSoft,slapstick] [~ ~ ~ [bassDrum,rim]]]@2 ~ [tom,bassDrum] ~!26").speed(1.1).gain("[0.42 [~ ~ ~ 0.36]]@2 ~ 0.42 ~!26").room(0.3);
const skins = sound("[[cajon,ht] [~ ~ ~ cajon:1]]@2 ~ [cajon:2,ht,slapstick] ~!26").speed(0.8).gain("[0.6 [~ ~ ~ 0.5]]@2 ~ 0.6 ~!26").room(0.3);
const roll = note("[g3,d4]@15 ~!15").sound("timpaniRoll").adsr(0.01, 1.7, 0.1, 0.3).gain(0.9).room(0.25);
// 鈸慢放、濾掉最亮的部分，就是爆炸後撐住的那片沙沙聲
const wash = sound("crash@16 ~!14").speed(0.6).adsr(0.003, 1.6, 0.15, 0.3).hpf(250).lpf(3200).gain(0.9).room(0.25);
const wash2 = sound("~!3 [crash,clash]@14 ~!13").speed(0.45).adsr(0.004, 1.4, 0.1, 0.3).hpf(200).lpf(2400).gain(0.8).room(0.25);
const gong = sound("gong@16 ~!14").speed(1).gain(0.34).hpf(150).lpf(2500).release(0.3).room(0.25);
const rubble = sound("[~ misc rim misc] [misc rim misc misc] [rim misc ~ misc] [misc misc rim ~] [misc ~ rim misc] [~ misc misc rim] [misc rim ~ misc] [misc ~ misc ~] [~ misc ~ rim] [misc ~ ~ misc] [~ ~ misc ~] [misc ~ ~ ~] ~!18")
  .speed(rand.seed(5).range(0.45, 1.1)).gain(rand.seed(6).range(0.25, 0.55)).lpf(5000).pan(rand.seed(7).range(0.2, 0.8)).room(0.25);
// 1.93 秒起一整片木頭落地：真的木塊、木箱、響板，音高和大小都打亂；2.15 秒後是零星的彈跳
const wood = (t, n) => t.speed(rand.seed(n).range(0.5, 1.05)).nudge(rand.seed(n + 20).range(0, 0.012)).pan(rand.seed(n + 40).range(0.2, 0.8)).bus(2).postgain(0.58).room(0.08);
const slam = sound("~!19 [cajon,cajon:2,slapstick] ~!10").speed("~!19 [1,1.1,0.7] ~!10").gain("~!19 [0.4,0.4,0.3] ~!10").nudge(0.03).bus(2).room(0.1);
const edge = wood(sound("~!19 [~ ~ woodblock:1 cajon:1] [woodblock cajon rim cajon:3] [~ woodblock:2 ~ ~] ~!8"), 1).gain("~!19 [~ ~ 0.4 0.5] [0.44 0.46 0.2 0.4] [~ 0.26 ~ ~] ~!8");
const again = sound("~!21 [~ ~ [cajon:2,woodblock:1] ~] ~!2 [cajon,woodblock:2] ~!5").speed(1).gain("~!21 [~ ~ 0.22 ~] ~!2 0.11 ~!5").bus(2).room(0.1);
const big = (t) => t.postgain(0.3).roomsize(2.5).roomlp(5000);
export default song({ title: "impact thunder", bpm: 80, bars: 1, loop: false, tail: 0 }, { hits: big(hits), skins: big(skins), roll: big(roll), wash: big(wash), wash2: big(wash2), gong: big(gong), rubble: big(rubble), slam, edge, again });
