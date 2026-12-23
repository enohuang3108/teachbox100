import { note, rand, sound, song } from "walzerjs";
// 30 格，每格 0.1 秒。亮、裂、乾：像岩石炸開；碎石一路噴到 1.4 秒
const crack = sound("[snareSoft,slapstick,rim,crash] ~!29").gain("[0.6,0.7,0.5,0.22] ~!29").lpf(9000).room(0.18);
const second = sound("[~ ~ slapstick ~] ~!29").speed(0.7).gain(0.4).room(0.18);
const boom = sound("[bassDrum,ht] ~!29").speed("[1.1,1.1] ~!29").gain("[0.24,0.34] ~!29").room(0.2);
const blast = sound("white@6 ~!24").adsr(0.002, 0.7, 0.45, 0.9).lpf(1400).lpenv(2.4).lpattack(0.001).lpdecay(0.6).lpsustain(0).hpf(200).gain(0.34).room(0.2);
const low = sound("pink@8 ~!22").adsr(0.004, 1, 0.55, 1).lpf(900).hpf(100).gain(0.7).room(0.2);
const spray = sound("[~ misc rim misc]!3 [rim misc misc rim]!3 [misc ~ misc rim]!3 [misc ~ ~ misc]!3 [~ misc ~ ~]!2 ~!16")
  .speed(rand.seed(5).range(0.7, 1.6)).gain(rand.seed(6).range(0.2, 0.5)).pan(rand.seed(7).range(0.1, 0.9)).nudge(rand.seed(8).range(0, 0.015)).lpf(7000).room(0.18);
const dirt = sound("~!2 guiro@4 ~!4 guiro@4 ~!16").speed(0.6).gain("~!2 0.3@4 ~!4 0.18@4 ~!16").lpf(4000).room(0.2);
// 1.93 秒起一整片木頭落地：真的木塊、木箱、響板，音高和大小都打亂；2.15 秒後是零星的彈跳
const wood = (t, n) => t.speed(rand.seed(n).range(0.5, 1.05)).nudge(rand.seed(n + 20).range(0, 0.012)).pan(rand.seed(n + 40).range(0.2, 0.8)).bus(2).postgain(0.58).room(0.08);
const fall = wood(sound("~!19 [~ cajon:1 woodblock:1 rim] [woodblock claves:1 cajon woodblock:2] [claves woodblock cajon:1 rim] [woodblock:1 ~ ~ ~] ~!7"), 1).gain("~!19 [~ 0.6 0.42 0.26] [0.44 0.34 0.5 0.4] [0.3 0.36 0.4 0.16] [0.24 ~ ~ ~] ~!7");
const more = wood(sound("~!19 [~ ~ cajon:2 woodblock:3] [cajon:3 woodblock:1 claves:2 cajon:2] [woodblock:2 ~ cajon ~] ~!8"), 2).gain("~!19 [~ ~ 0.5 0.36] [0.5 0.36 0.24 0.46] [0.3 ~ 0.24 ~] ~!8");
const bounce = wood(sound("~!22 [~ claves ~ woodblock:1] [~ ~ woodblock:2 ~] [claves ~ ~ rim] [~ ~ woodblock ~] [~ ~ ~ claves:1] ~!3"), 3).gain("~!22 [~ 0.15 ~ 0.17] [~ ~ 0.13 ~] [0.08 ~ ~ 0.06] [~ ~ 0.07 ~] [~ ~ ~ 0.04] ~!3");
const big = (t) => t.roomsize(1.6).roomlp(7000);
export default song({ title: "impact shatter", bpm: 80, bars: 1, loop: false, tail: 0 }, { crack: big(crack), second: big(second), boom: big(boom), blast: big(blast), low: big(low), spray: big(spray), dirt: big(dirt), fall, more, bounce });
