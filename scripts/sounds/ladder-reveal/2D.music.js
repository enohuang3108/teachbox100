import { note, song } from "walzerjs";
// 短、短、長，最後停在高的
const l0 = note("d5 ~!11 d5 ~!15 [g4,b4,g5] ~!64 ~!37").sound("marimba").gain("0.281 ~!11 0.315 ~!15 0.446 ~!64 ~!37").gate(40).release(0.28).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "ladder-reveal-d", bpm: 184.615, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.9) }, { l0 });
