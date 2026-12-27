import { note, song, sound } from "walzerjs";
// 啵一聲爆開，底下咚一下，不嚇人
const l0 = note("d4 ~!64 ~!25").sound("sine").gain("0.354 ~!64 ~!25").gate(16).release(0.05).partials([1, 0.12, 0.05]).penv(-9).pdecay(0.05).adsr(0.003, 0.13, 0, 0.03).room(0.08);
const l1 = sound("~!2 tom ~!64 ~!23").speed("~!2 1.5 ~!64 ~!23").gain("~!2 0.281 ~!64 ~!23").gate(25).release(0.14).hpf(150).lpf(1100).room(0.14);
const l2 = sound("~!2 cajon:2 ~!64 ~!23").speed("~!2 0.9 ~!64 ~!23").gain("~!2 0.446 ~!64 ~!23").gate(14).release(0.05).hpf(110).lpf(1500).room(0.12);
export default song({ title: "password-boom-d", bpm: 266.667, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1, l2 });
