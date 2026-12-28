import { song, sound } from "walzerjs";
// 喀、喀、喀！扎實的旋鈕
const l0 = sound("rimclick ~!59 rimclick ~!59 rimclick ~!39").speed("0.62 ~!59 0.62 ~!59 0.62 ~!39").gain("0.54 ~!59 0.63 ~!59 0.9 ~!39").gate(10).release(0.02).lpf(4500);
const l1 = sound("white ~!59 white ~!59 white ~!39").speed("1 ~!59 1 ~!59 1 ~!39").gain("0.24 ~!59 0.28 ~!59 0.4 ~!39").gate(6).release(0.003).adsr(0.0005, 0.006, 0, 0.003).hpf(1500).lpf(7000);
const l2 = sound("cajon:2 ~!59 cajon:2 ~!59 cajon:2 ~!39").speed("1.7 ~!59 1.7 ~!59 1.7 ~!39").gain("0.18 ~!59 0.21 ~!59 0.3 ~!39").gate(8).release(0.02).hpf(200).lpf(1500);
export default song({ title: "gacha-turn-a", bpm: 300, bars: 1, loop: false, tail: 0 }, { l0, l1, l2 });
