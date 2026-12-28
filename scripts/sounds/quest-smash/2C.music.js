import { song, sound } from "walzerjs";
// 咚，石頭喀喀掉兩下
const l0 = sound("tom ~!64 ~!15").speed("1.05 ~!64 ~!15").gain("0.354 ~!64 ~!15").gate(30).release(0.14).hpf(150).lpf(1100).room(0.14);
const l1 = sound("cajon:2 ~!64 ~!15").speed("0.8 ~!64 ~!15").gain("0.5 ~!64 ~!15").gate(14).release(0.05).hpf(110).lpf(1500).room(0.12);
const l2 = sound("~!20 rimclick ~!11 rimclick ~!47").speed("~!20 0.75 ~!11 0.85 ~!47").gain("~!20 0.315 ~!11 0.177 ~!47").gate(7).release(0.05).lpf(2600).room(0.12);
const l3 = sound("~!20 cajon:2 ~!11 cajon:2 ~!47").speed("~!20 1.537 ~!11 1.742 ~!47").gain("~!20 0.1 ~!11 0.056 ~!47").gate(7).release(0.05).hpf(180).lpf(1300).room(0.1);
export default song({ title: "quest-smash-c", bpm: 300, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1, l2, l3 });
