import { note, song, sound } from "walzerjs";
// 指針喀一聲停住，木琴和弦跟著響
const l0 = sound("rimclick ~!64 ~!64 ~!1").speed("0.72 ~!64 ~!64 ~!1").gain("0.792 ~!64 ~!64 ~!1").gate(8).release(0.05).lpf(2600).room(0.12);
const l1 = sound("cajon:2 ~!64 ~!64 ~!1").speed("1.476 ~!64 ~!64 ~!1").gain("0.251 ~!64 ~!64 ~!1").gate(8).release(0.05).hpf(180).lpf(1300).room(0.1);
const l2 = note("~!9 [g4,d5] ~!15 [b4,d5,g5] ~!64 ~!40").sound("marimba").gain("~!9 0.315 ~!15 0.446 ~!64 ~!40").gate(45).release(0.3).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "wheel-win-d", bpm: 184.615, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.9) }, { l0, l1, l2 });
