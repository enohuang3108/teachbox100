import { note, song, sound } from "walzerjs";
// 木琴很快往上跑，彈珠衝上去
const l0 = sound("cajon:2 ~!64 ~!15").speed("1.4 ~!64 ~!15").gain("0.446 ~!64 ~!15").gate(10).release(0.05).hpf(110).lpf(1500).room(0.12);
const l1 = note("g4 ~!5 b4 ~!5 d5 ~!6 g5 ~!60").sound("marimba").gain("0.315 ~!5 0.315 ~!5 0.354 ~!6 0.446 ~!60").gate(14).release(0.12).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "ladder-launch-b", bpm: 300, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
