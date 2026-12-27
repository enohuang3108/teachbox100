import { song, sound } from "walzerjs";
// 每一下是「喀嗒」，轉過去再卡住
const l0 = sound("rimclick ~!8 rimclick ~!20 rimclick ~!8 rimclick ~!20 rimclick ~!8 rimclick ~!30").speed("0.95 ~!8 0.7 ~!20 0.95 ~!8 0.7 ~!20 0.95 ~!8 0.7 ~!30").gain("0.397 ~!8 0.792 ~!20 0.397 ~!8 0.792 ~!20 0.397 ~!8 0.792 ~!30").gate(8).release(0.05).lpf(2600).room(0.12);
const l1 = sound("cajon:2 ~!8 cajon:2 ~!20 cajon:2 ~!8 cajon:2 ~!20 cajon:2 ~!8 cajon:2 ~!30").speed("1.947 ~!8 1.435 ~!20 1.947 ~!8 1.435 ~!20 1.947 ~!8 1.435 ~!30").gain("0.126 ~!8 0.251 ~!20 0.126 ~!8 0.251 ~!20 0.126 ~!8 0.251 ~!30").gate(8).release(0.05).hpf(180).lpf(1300).room(0.1);
export default song({ title: "gacha-turn-b", bpm: 240, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
