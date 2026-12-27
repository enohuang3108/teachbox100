import { song, sound } from "walzerjs";
// 很快兩下，叩喀
const l0 = sound("cajon:2 ~!39").speed("1.1 ~!39").gain("0.5 ~!39").gate(7).release(0.05).hpf(110).lpf(1500).room(0.12);
const l1 = sound("~!7 rimclick ~!32").speed("~!7 0.75 ~!32").gain("~!7 0.792 ~!32").gate(8).release(0.05).lpf(2600).room(0.12);
const l2 = sound("~!7 cajon:2 ~!32").speed("~!7 1.537 ~!32").gain("~!7 0.251 ~!32").gate(8).release(0.05).hpf(180).lpf(1300).room(0.1);
export default song({ title: "quest-slash-c", bpm: 600, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1, l2 });
