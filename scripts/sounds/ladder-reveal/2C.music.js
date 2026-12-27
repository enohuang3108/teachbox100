import { note, song } from "walzerjs";
// 由低往高刷成一個和弦
const l0 = note("g3 ~!5 d4 ~!5 b4 ~!5 d5 ~!5 g5 ~!64 ~!41").sound("marimba").gain("0.281 ~!5 0.315 ~!5 0.354 ~!5 0.397 ~!5 0.446 ~!64 ~!41").gate(50).release(0.3).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "ladder-reveal-c", bpm: 184.615, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1) }, { l0 });
