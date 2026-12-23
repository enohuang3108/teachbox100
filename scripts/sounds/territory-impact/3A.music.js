import { note, rand, sound, song } from "walzerjs";
// 30 格，每格 0.1 秒
// 爆炸三層：一開始的裂聲、中間的轟、撐一秒多的碎石和氣流
const crack = sound("[snareSoft,rim,slapstick] ~!29").gain("[0.5,0.4,0.5] ~!29").room(0.25);
const boom = sound("[bassDrum,tom,ht] ~!29").speed("[1,0.8,1] ~!29").gain("[0.26,0.36,0.36] ~!29").room(0.3);
const skin = note("[d3,g3] ~!29").sound("timpani").gain(0.34).room(0.3);
const blast = sound("pink@9 ~!21").adsr(0.003, 1.2, 0.6, 1.1).lpf(700).lpenv(3).lpattack(0.001).lpdecay(1).lpsustain(0).hpf(90).gain(0.75).room(0.2);
const deep = sound("brown@10 ~!20").adsr(0.003, 1.2, 0.6, 0.7).lpf(420).gain(0.6).room(0.2);
const air = sound("pink@8 ~!22").adsr(0.004, 1.1, 0.35, 0.6).hpf(900).lpf(7500).gain(0.2).room(0.2);
const rubble = sound("~ [misc rim misc misc] [rim misc misc ~] [misc ~ rim misc] [misc rim ~ misc] [misc ~ misc ~] [~ rim ~ misc] [misc ~ ~ ~] [~ misc ~ ~] ~!21")
  .speed(rand.seed(5).range(0.5, 1.1)).gain(rand.seed(6).range(0.2, 0.45)).lpf(5500).pan(rand.seed(7).range(0.2, 0.8)).room(0.25);
// 1.93 秒起一整片木頭落地：真的木塊、木箱、響板，音高和大小都打亂；2.15 秒後是零星的彈跳
const wood = (t, n) => t.speed(rand.seed(n).range(0.5, 1.05)).nudge(rand.seed(n + 20).range(0, 0.012)).pan(rand.seed(n + 40).range(0.2, 0.8)).bus(2).postgain(0.58).room(0.08);
const fall = wood(sound("~!19 [~ cajon:2 woodblock:1 cajon] [woodblock cajon:3 claves cajon:1] [cajon:2 woodblock:2 cajon ~] ~!8"), 1).gain("~!19 [~ 0.62 0.4 0.6] [0.42 0.66 0.3 0.6] [0.5 0.34 0.3 ~] ~!8");
const more = wood(sound("~!19 [~ ~ slitdrum cajon:3] [cajon rim cajon:2 woodblock:3] [rim ~ woodblock:1 ~] ~!8"), 2).gain("~!19 [~ ~ 0.3 0.5] [0.55 0.2 0.5 0.3] [0.14 ~ 0.2 ~] ~!8");
const board = sound("~!19 [~ ~ ht ~] ~!10").speed(1.1).gain(0.13).bus(2).room(0.08);
const bounce = wood(sound("~!21 [~ ~ ~ cajon:1] [~ woodblock:2 ~ ~] [cajon:2 ~ ~ woodblock:1] [~ ~ claves ~] [~ cajon ~ ~] ~!4"), 3).gain("~!21 [~ ~ ~ 0.26] [~ 0.17 ~ ~] [0.17 ~ ~ 0.11] [~ ~ 0.06 ~] [~ 0.08 ~ ~] ~!4");
const big = (t) => t.roomsize(2.5).roomlp(5000);
export default song({ title: "impact blast", bpm: 80, bars: 1, loop: false, tail: 0 }, { crack: big(crack), boom: big(boom), skin: big(skin), blast: big(blast), deep: big(deep), air: big(air), rubble: big(rubble), fall, more, board, bounce });
