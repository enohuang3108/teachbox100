import { song, sound } from "walzerjs";
// 釘子敲進去一下，短短的
const l0 = sound("rimclick ~!39").speed("0.9 ~!39").gain("0.792 ~!39").gate(8).release(0.05).lpf(3000).room(0.08);
const l1 = sound("cajon:2 ~!39").speed("1.8 ~!39").gain("0.354 ~!39").gate(8).release(0.05).hpf(180).lpf(1300).room(0.1);
export default song({ title: "rail-track-c", bpm: 600, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
