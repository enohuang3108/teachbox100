import { song, sound } from "walzerjs";
// 石頭喀一聲敲中，底下有份量
const l0 = sound("rimclick ~!39").speed("0.7 ~!39").gain("0.792 ~!39").gate(8).release(0.05).lpf(2600).room(0.12);
const l1 = sound("cajon:2 ~!39").speed("1.435 ~!39").gain("0.251 ~!39").gate(8).release(0.05).hpf(180).lpf(1300).room(0.1);
const l2 = sound("cajon:2 ~!39").speed("0.9 ~!39").gain("0.446 ~!39").gate(10).release(0.05).hpf(110).lpf(1500).room(0.12);
export default song({ title: "quest-slash-b", bpm: 600, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1, l2 });
