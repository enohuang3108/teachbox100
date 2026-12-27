import { song, sound } from "walzerjs";
// 三下喀，越轉越低，最後卡到底
const l0 = sound("rimclick ~!29 rimclick ~!29 rimclick ~!39").speed("0.95 ~!29 0.8 ~!29 0.62 ~!39").gain("0.561 ~!29 0.629 ~!29 0.792 ~!39").gate(10).release(0.05).lpf(2600).room(0.12);
const l1 = sound("cajon:2 ~!29 cajon:2 ~!29 cajon:2 ~!39").speed("1.947 ~!29 1.64 ~!29 1.271 ~!39").gain("0.177 ~!29 0.199 ~!29 0.251 ~!39").gate(10).release(0.05).hpf(180).lpf(1300).room(0.1);
const l2 = sound("~!60 cajon:2 ~!39").speed("~!60 1 ~!39").gain("~!60 0.354 ~!39").gate(14).release(0.05).hpf(110).lpf(1500).room(0.12);
export default song({ title: "gacha-turn-d", bpm: 240, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1, l2 });
