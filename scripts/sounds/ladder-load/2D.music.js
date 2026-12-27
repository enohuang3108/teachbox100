import { note, song } from "walzerjs";
// 小小的「啵」，像塞進去
const l0 = note("d5 ~!29").sound("sine").gain("0.281 ~!29").gate(16).release(0.05).partials([1, 0.12, 0.05]).penv(-9).pdecay(0.05).adsr(0.003, 0.13, 0, 0.03).room(0.08);
export default song({ title: "ladder-load-d", bpm: 800, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0 });
