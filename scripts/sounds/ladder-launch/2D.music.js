import { note, song, sound } from "walzerjs";
// 木琴一個音往上滑，像彈簧
const l0 = sound("cajon:2 ~!64 ~!5").speed("1.3 ~!64 ~!5").gain("0.5 ~!64 ~!5").gate(10).release(0.05).hpf(110).lpf(1500).room(0.12);
const l1 = note("d5 ~!64 ~!5").sound("marimba").gain("0.446 ~!64 ~!5").gate(25).release(0.15).begin(0.012).attack(0.002).penv(-7).pdecay(0.13).room(0.12);
export default song({ title: "ladder-launch-d", bpm: 342.857, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
