import { song, sound } from "walzerjs";
// 照原本那聲：沉沉一撞，留一點碎響
const l0 = sound("tom ~!64 ~!25").speed("0.95 ~!64 ~!25").gain("0.354 ~!64 ~!25").gate(50).release(0.14).hpf(150).lpf(1000).room(0.14);
const l1 = sound("cajon:2 ~!64 ~!25").speed("0.75 ~!64 ~!25").gain("0.561 ~!64 ~!25").gate(18).release(0.05).hpf(110).lpf(1500).room(0.12);
const l2 = sound("~!8 misc:2 ~!8 misc:2 ~!11 misc:2 ~!60").speed("~!8 0.8 ~!8 0.9 ~!11 0.75 ~!60").gain("~!8 0.225 ~!8 0.16 ~!11 0.113 ~!60").postgain(1.399).gate(8).release(0.05).hpf(250).lpf(2200).room(0.12);
export default song({ title: "quest-smash-a", bpm: 266.667, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1, l2 });
