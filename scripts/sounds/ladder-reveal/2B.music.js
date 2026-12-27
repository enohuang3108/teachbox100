import { note, song } from "walzerjs";
// 四個音像唱完一句，落回主音
const l0 = note("b4 ~!14 a4 ~!14 d5 ~!19 [d4,g4] ~!64 ~!35").sound("marimba").gain("0.315 ~!14 0.281 ~!14 0.315 ~!19 0.446 ~!64 ~!35").gate(30).release(0.25).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "ladder-reveal-b", bpm: 160, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.9) }, { l0 });
