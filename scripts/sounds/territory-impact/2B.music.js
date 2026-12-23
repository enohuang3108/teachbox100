import { note, song, sound } from "walzerjs";
// 1.18 秒起一段倒放的鑼越來越大，剛好在 1.93 秒停住，土地同時蓋回去
const skin = note("g3 ~!29").sound("timpani").gain(0.36).room(0.3);
const drum = sound("bassDrum ~!29").gain(0.14).room(0.3);
// 白板喇叭放不出很低的音，份量放在 G3 到 D4
const slab = note("[d3,g3,d4] ~!29").sound("marimba").begin(0.015).attack(0.002).gain(0.42).room(0.3);
const crack = note("[g4,d5] ~!29").sound("marimba").gain(0.36).release(0.15).room(0.3);
const breath = sound("~!11 gong@9 ~!10").speed(-2).begin(0.83).gain(0.16).hpf(150).lpf(2500).nudge(0.08).room(0.1);
const all = note("~!19 [g3,a3,d4,e4,g4] ~!10").sound("marimba").begin(0.015).attack(0.002).nudge(0.03).gain(0.2).gate(0.9).release(0.1).bus(2).room(0.12);
const edge = note("~!19 [d6,g6] ~!10").sound("marimba").nudge(0.03).gain(0.08).gate(0.4).release(0.04).bus(2).room(0.12);
const low = note("~!19 d3 ~!10").sound("timpani").nudge(0.03).gain(0.13).bus(2).room(0.12);
const thump = sound("~!19 kickSoft ~!10").nudge(0.03).gain(0.12).hpf(90).bus(2).room(0.12);
const after = note("~!20 [a3 ~ ~ ~ ~] [d4 ~ ~ ~ ~] ~!8").sound("marimba").nudge(0.02).gain("~!20 0.14 0.09 ~!8").gate(0.9).release(0.05).bus(2).room(0.12);
const shape = (t) => t.roomsize(2).roomlp(1800);
export default song({ title: "impact breath", bpm: 80, bars: 1, loop: false, tail: 0 }, { skin: shape(skin), drum: shape(drum), slab: shape(slab), crack: shape(crack), breath: shape(breath), all, edge, low, thump, after });
