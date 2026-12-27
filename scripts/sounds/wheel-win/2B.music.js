import { note, song } from "walzerjs";
// 木琴連跳三步，越跳越高
const l0 = note("g4 ~!8 d5 ~!8 b4 ~!10 [d5,g5] ~!64 ~!36").sound("marimba").gain("0.446 ~!8 0.354 ~!8 0.315 ~!10 0.446 ~!64 ~!36").gate(40).release(0.28).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "wheel-win-b", bpm: 184.615, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.9) }, { l0 });
