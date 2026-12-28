import { note, song, sound } from "walzerjs";
// 啵一聲彈出去
const l0 = note("g4 ~!39").sound("sine").gain("0.315 ~!39").gate(16).release(0.05).partials([1, 0.12, 0.05]).penv(-9).pdecay(0.05).adsr(0.003, 0.13, 0, 0.03).room(0.08);
const l1 = sound("cajon:2 ~!39").speed("1.3 ~!39").gain("0.354 ~!39").gate(10).release(0.05).hpf(110).lpf(1500).room(0.12);
export default song({ title: "ladder-launch-a", bpm: 600, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
