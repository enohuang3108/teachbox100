import { song, sound } from "walzerjs";
// 旋鈕喀、喀、喀，三下一樣清楚
const l0 = sound("rimclick ~!29 rimclick ~!29 rimclick ~!39").speed("0.72 ~!29 0.72 ~!29 0.72 ~!39").gain("0.792 ~!29 0.792 ~!29 0.792 ~!39").gate(10).release(0.05).lpf(2600).room(0.12);
const l1 = sound("cajon:2 ~!29 cajon:2 ~!29 cajon:2 ~!39").speed("1.476 ~!29 1.476 ~!29 1.476 ~!39").gain("0.251 ~!29 0.251 ~!29 0.251 ~!39").gate(10).release(0.05).hpf(180).lpf(1300).room(0.1);
export default song({ title: "gacha-turn-a", bpm: 240, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
