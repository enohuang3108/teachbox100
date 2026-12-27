import { note, song, sound } from "walzerjs";
// 跟扭蛋打開同一句：一個音，再亮成和弦
const l0 = sound("cajon:2 ~!64 ~!64 ~!11").speed("1.5 ~!64 ~!64 ~!11").gain("0.315 ~!64 ~!64 ~!11").gate(8).release(0.05).hpf(110).lpf(1500).room(0.12);
const l1 = note("d5 ~!14 [b4,g5] ~!64 ~!60").sound("marimba").gain("0.315 ~!14 0.446 ~!64 ~!60").gate(50).release(0.3).begin(0.012).attack(0.002).room(0.12);
const l2 = note("~!15 [g4,d5] ~!64 ~!60").sound("vibraphone").gain("~!15 0.112 ~!64 ~!60").gate(80).release(0.4).lpf(4000).room(0.2);
export default song({ title: "wheel-win-a", bpm: 171.429, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1) }, { l0, l1, l2 });
