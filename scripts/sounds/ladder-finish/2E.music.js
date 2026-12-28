import { note, song, sound } from "walzerjs";
// 8 號「木板聲再輕一點」：木箱那一下小 8 dB、起音放軟一點，木琴完全不動
const l0 = note("[g4,d5] ~!49").sound("marimba").gain("0.446 ~!49").gate(18).release(0.13).begin(0.012).attack(0.002).room(0.12);
const l1 = sound("cajon:2 ~!49").speed("1.5 ~!49").attack(0.004).gain("0.112 ~!49").gate(8).release(0.05).hpf(110).lpf(1500).room(0.12);
export default song({ title: "ladder-finish-d2", bpm: 480, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
