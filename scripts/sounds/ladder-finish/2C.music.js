import { note, song, sound } from "walzerjs";
// 木琴往下落一步，到了
const l0 = sound("cajon:2 ~!49").speed("1.6 ~!49").gain("0.281 ~!49").gate(8).release(0.05).hpf(110).lpf(1500).room(0.12);
const l1 = note("d5 ~!7 g4 ~!41").sound("marimba").gain("0.354 ~!7 0.446 ~!41").gate(16).release(0.12).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "ladder-finish-c", bpm: 480, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
