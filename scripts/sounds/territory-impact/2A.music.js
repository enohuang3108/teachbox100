import { note, rand, song, sound } from "walzerjs";
// 30 格，每格 0.1 秒。0 秒砸下，中間不放新東西，1.93 到 2.10 秒落下 8 塊，後面三下是小彈跳
const skin = note("g3 ~!29").sound("timpani").gain(0.36).room(0.3);
const drum = sound("bassDrum ~!29").gain(0.14).room(0.3);
// 白板喇叭放不出很低的音，份量放在 G3 到 D4
const slab = note("[d3,g3,d4] ~!29").sound("marimba").begin(0.015).attack(0.002).gain(0.42).room(0.3);
const crack = note("[g4,d5] ~!29").sound("marimba").gain(0.36).release(0.15).room(0.3);
// 落下的木塊用另一個房間，乾乾的才像在眼前；音高打亂，不能排成旋律
const dry = (t, seed) => t.sound("marimba").begin(0.015).attack(0.002).nudge(rand.seed(seed).range(0, 0.008)).pan(rand.seed(seed + 9).range(0.25, 0.75)).bus(2).room(0.1);
const blocks = dry(note("~!19 [~ g3 d4 a3] [e4 b3 g4 d4] [g3 ~ ~ ~] ~!8"), 1).gain("~!19 [~ 0.34 0.26 0.28] [0.27 0.3 0.26 0.3] [0.32 ~ ~ ~] ~!8").gate(0.9).release(0.05);
const edges = dry(note("~!19 [~ g6 ~ d6] [~ e6 ~ g6] [d6 ~ ~ ~] ~!8"), 2).gain(0.09).gate(0.5).release(0.03);
const weight = dry(note("~!20 [d3,g3] ~!9"), 3).gain(0.2).release(0.1);
const thump = sound("~!20 kickSoft ~!9").gain(0.13).hpf(90).bus(2).room(0.1);
const bounce = dry(note("~!21 [~ ~ b3 ~] [d4 ~ ~ g3] ~!7"), 4).gain(0.12).gate(0.9).release(0.05);
const shape = (t) => t.roomsize(2).roomlp(1800);
export default song({ title: "impact scatter", bpm: 80, bars: 1, loop: false, tail: 0 }, { skin: shape(skin), drum: shape(drum), slab: shape(slab), crack: shape(crack), blocks, edges, weight, thump, bounce });
