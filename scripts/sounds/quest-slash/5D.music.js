import { note, song, sound } from "walzerjs";
// 敲在木頭上：扣！
const l0 = sound("rimclick ~!59").speed("0.8 ~!59").gain("0.9 ~!59").gate(12).release(0.02).lpf(5000);
const l1 = sound("white ~!59").speed("1 ~!59").gain("0.5 ~!59").gate(6).release(0.003).adsr(0.0005, 0.012, 0, 0.003).hpf(1500).lpf(7000);
const l2 = note("g4 ~!59").sound("sine").gain("0.35 ~!59").gate(14).release(0.01).adsr(0.0005, 0.05, 0, 0.01).fm(3, 1.42).fmdecay(0.015).fmsustain(0).hpf(300).lpf(8000);
export default song({ title: "quest-slash-d", bpm: 800, bars: 1, loop: false, tail: 0 }, { l0, l1, l2 });
