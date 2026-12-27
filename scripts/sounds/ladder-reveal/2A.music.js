import { note, song } from "walzerjs";
// 木琴一個音，停一下，再打開成和弦
const l0 = note("d5 ~!19 [b4,g5] ~!64 ~!45").sound("marimba").gain("0.315 ~!19 0.446 ~!64 ~!45").gate(45).release(0.3).begin(0.012).attack(0.002).room(0.12);
const l1 = note("~!20 [g4,d5] ~!64 ~!45").sound("vibraphone").gain("~!20 0.1 ~!64 ~!45").gate(70).release(0.4).lpf(4000).room(0.2);
export default song({ title: "ladder-reveal-a", bpm: 184.615, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1) }, { l0, l1 });
