import { note, song, sound } from "walzerjs";
// 30 格，每格 0.1 秒。砸下時低低的鑼留著餘韻；1.93 到 2.12 秒十三片很快刷過去，最後一片最大聲
const skin = note("d3 ~!29").sound("timpani").gain(0.34).room(0.25);
const slab = note("[d3,g3,d4] ~!29").sound("marimba").begin(0.015).attack(0.002).gain(0.42).room(0.25);
const crack = note("[g4,d5] ~!29").sound("marimba").gain(0.36).release(0.15).room(0.25);
const gong = sound("gong@18 ~!12").speed(0.8).gain(0.11).lpf(1400).release(0.3).room(0.2);
const dry = (t) => t.nudge(0.03).bus(2).room(0.1);
const row = dry(note("~!19 [g3 a3 b3 d4 e4 g4] [a4 b4 d5 e5 g5 ~] ~!9").sound("marimba").begin(0.015).attack(0.002)).gain("~!19 [0.24 0.2 0.2 0.21 0.22 0.23] [0.24 0.25 0.27 0.29 0.34 ~] ~!9").gate(1.2).release(0.05);
const lead = dry(note("~!19 [d6 ~ ~ ~ ~ ~] ~!10").sound("marimba")).gain(0.12).gate(0.8).release(0.04);
const end = dry(note("~!21 [g3,d4] ~!8").sound("marimba").begin(0.015).attack(0.002)).gain(0.3).gate(0.8).release(0.1);
const thump = dry(sound("~!21 kickSoft ~!8")).gain(0.13).hpf(90);
const shape = (t) => t.roomsize(2).roomlp(2200);
export default song({ title: "impact domino", bpm: 80, bars: 1, loop: false, tail: 0 }, { skin: shape(skin), slab: shape(slab), crack: shape(crack), gong: shape(gong), row, lead, end, thump });
