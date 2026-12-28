import { note, song, sound } from "walzerjs";
// 咚，帶一個木琴低音
const l0 = sound("tom ~!64 ~!5").speed("1.15 ~!64 ~!5").gain("0.354 ~!64 ~!5").gate(25).release(0.14).hpf(150).lpf(1100).room(0.14);
const l1 = note("[g3,d4] ~!64 ~!5").sound("marimba").gain("0.315 ~!64 ~!5").gate(20).release(0.14).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "quest-smash-d", bpm: 342.857, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
