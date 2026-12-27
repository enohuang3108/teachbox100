import { song, sound } from "walzerjs";
// 沉沉一撞，停一下，再咚地翻倒
const l0 = sound("tom ~!64 ~!15 tom ~!64 ~!5").speed("1 ~!64 ~!15 1.3 ~!64 ~!5").gain("0.354 ~!64 ~!15 0.177 ~!64 ~!5").gate(40).release(0.14).hpf(150).lpf(1000).room(0.14);
const l1 = sound("cajon:2 ~!64 ~!15 cajon:2 ~!64 ~!5").speed("0.75 ~!64 ~!15 0.95 ~!64 ~!5").gain("0.561 ~!64 ~!15 0.281 ~!64 ~!5").gate(18).release(0.05).hpf(110).lpf(1500).room(0.12);
export default song({ title: "rail-crash-a", bpm: 160, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.9) }, { l0, l1 });
