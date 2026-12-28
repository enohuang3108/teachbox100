import { note, song, sound } from "walzerjs";
// 厚石頭：叩，再一點點磨到底
const l0 = sound("rimclick ~!14 rimclick ~!44").speed("0.45 ~!14 0.7 ~!44").gain("0.9 ~!14 0.12 ~!44").gate(12).release(0.02).lpf(3200);
const l1 = note("d4 ~!59").sound("sine").gain("0.35 ~!59").gate(13).release(0.01).adsr(0.0005, 0.045, 0, 0.01).fm(2.5, 1.58).fmdecay(0.02).fmsustain(0).hpf(300).lpf(3500);
const l2 = sound("white ~!59").speed("1 ~!59").gain("0.25 ~!59").gate(6).release(0.003).adsr(0.0005, 0.012, 0, 0.003).hpf(900).lpf(4000);
export default song({ title: "password-put-b", bpm: 800, bars: 1, loop: false, tail: 0 }, { l0, l1, l2 });
