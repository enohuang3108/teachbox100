import { note, song, sound } from "walzerjs";
// 冰晶敲碎：叮喀！
const l0 = sound("white ~!64 ~!5").speed("1 ~!64 ~!5").gain("0.7 ~!64 ~!5").gate(6).release(0.003).adsr(0.0005, 0.01, 0, 0.003).hpf(2500).lpf(10000);
const l1 = note("d5 ~!64 ~!5").sound("sine").gain("0.6 ~!64 ~!5").gate(14).release(0.01).adsr(0.0005, 0.05, 0, 0.01).fm(6, 2.76).fmdecay(0.02).fmsustain(0).hpf(300).lpf(8000);
const l2 = note("d4 ~!64 ~!5").sound("sawtooth").gain("0.35 ~!64 ~!5").gate(13).release(0.01).adsr(0.0008, 0.045, 0, 0.01).penv(14).pdecay(0.03).lpf(300).lpenv(4.2).lpdecay(0.027).lpsustain(0).ftype("ladder").drive(2);
const l3 = note("~!14 a6 ~!7 d7 ~!47").sound("sine").gain("~!14 0.05 ~!7 0.03 ~!47").gate(14).release(0.01).adsr(0.0005, 0.05, 0, 0.01).fm(1.5, 2.76).fmdecay(0.02).fmsustain(0).hpf(300).lpf(8000);
export default song({ title: "quest-slash-b", bpm: 685.714, bars: 1, loop: false, tail: 0 }, { l0, l1, l2, l3 });
