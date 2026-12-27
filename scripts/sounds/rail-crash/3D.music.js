import { song, sound } from "walzerjs";
// 撞一下，輪子喀、喀、喀慢慢停
const l0 = sound("tom ~!64 ~!64 ~!31").speed("1.05 ~!64 ~!64 ~!31").gain("0.354 ~!64 ~!64 ~!31").gate(30).release(0.14).hpf(150).lpf(1100).room(0.14);
const l1 = sound("cajon:2 ~!64 ~!64 ~!31").speed("0.8 ~!64 ~!64 ~!31").gain("0.5 ~!64 ~!64 ~!31").gate(14).release(0.05).hpf(110).lpf(1500).room(0.12);
const l2 = sound("~!28 rimclick ~!16 rimclick ~!20 rimclick ~!25 rimclick ~!64 ~!3").speed("~!28 0.85 ~!16 0.82 ~!20 0.78 ~!25 0.75 ~!64 ~!3").gain("~!28 0.354 ~!16 0.281 ~!20 0.223 ~!25 0.177 ~!64 ~!3").gate(7).release(0.05).lpf(2600).room(0.12);
const l3 = sound("~!28 cajon:2 ~!16 cajon:2 ~!20 cajon:2 ~!25 cajon:2 ~!64 ~!3").speed("~!28 1.742 ~!16 1.681 ~!20 1.599 ~!25 1.537 ~!64 ~!3").gain("~!28 0.112 ~!16 0.089 ~!20 0.071 ~!25 0.056 ~!64 ~!3").gate(7).release(0.05).hpf(180).lpf(1300).room(0.1);
export default song({ title: "rail-crash-d", bpm: 150, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { l0, l1, l2, l3 });
