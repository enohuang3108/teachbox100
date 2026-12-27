import { note, song, sound } from "walzerjs";
// 木琴低低一點，很短
const l0 = note("g4 ~!29").sound("marimba").gain("0.446 ~!29").gate(8).release(0.07).begin(0.012).attack(0.002).room(0.12);
const l1 = sound("cajon:2 ~!29").speed("1.9 ~!29").gain("0.223 ~!29").gate(5).release(0.05).hpf(110).lpf(1500).room(0.12);
export default song({ title: "ladder-load-b", bpm: 800, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
