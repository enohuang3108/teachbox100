import { note, song, sound } from "walzerjs";
// 咚，木琴一個一個落下來，像碎片
const l0 = sound("tom ~!64 ~!64 ~!31").speed("1.2 ~!64 ~!64 ~!31").gain("0.354 ~!64 ~!64 ~!31").gate(35).release(0.14).hpf(150).lpf(1100).room(0.14);
const l1 = note("~!18 d5 ~!10 b4 ~!11 a4 ~!12 g4 ~!15 d4 ~!64 ~!25").sound("marimba").gain("~!18 0.251 ~!10 0.251 ~!11 0.223 ~!12 0.223 ~!15 0.281 ~!64 ~!25").gate(16).release(0.14).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "password-boom-c", bpm: 150, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.9) }, { l0, l1 });
