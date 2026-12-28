import { song, sound } from "walzerjs";
// 石頭喀一聲，停住
const l0 = sound("rimclick ~!39").speed("0.68 ~!39").gain("0.792 ~!39").gate(10).release(0.05).lpf(2600).room(0.12);
const l1 = sound("cajon:2 ~!39").speed("1.394 ~!39").gain("0.251 ~!39").gate(10).release(0.05).hpf(180).lpf(1300).room(0.1);
export default song({ title: "ladder-finish-b", bpm: 600, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
