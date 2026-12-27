import { note, song, sound } from "walzerjs";
// 咚，低低的木琴同音兩下，跟答錯同一家
const l0 = sound("tom ~!64 ~!45").speed("1.2 ~!64 ~!45").gain("0.354 ~!64 ~!45").gate(25).release(0.14).hpf(150).lpf(1100).room(0.14);
const l1 = note("~!30 d4 ~!15 d4 ~!63").sound("marimba").gain("~!30 0.354 ~!15 0.315 ~!63").gate(14).release(0.12).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "rail-crash-c", bpm: 218.182, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
