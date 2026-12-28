import { note, song, sound } from "walzerjs";
// 冰槍撞碎：鏗砰！
const l0 = sound("white ~!64 ~!25").speed("1 ~!64 ~!25").gain("0.9 ~!64 ~!25").gate(6).release(0.003).adsr(0.0005, 0.016, 0, 0.003).hpf(2200).lpf(10000);
const l1 = note("g4 ~!64 ~!25").sound("sine").gain("0.7 ~!64 ~!25").gate(22).release(0.01).adsr(0.0005, 0.09, 0, 0.01).fm(7, 2.76).fmdecay(0.03).fmsustain(0).hpf(300).lpf(8000);
const l2 = note("c3 ~!64 ~!25").sound("sawtooth").gain("0.8 ~!64 ~!25").gate(24).release(0.01).adsr(0.0008, 0.1, 0, 0.01).penv(24).pdecay(0.04).lpf(300).lpenv(4.2).lpdecay(0.06).lpsustain(0).ftype("ladder").drive(2);
const l3 = note("~!18 d6 ~!7 b6 ~!9 g6 ~!53").sound("sine").gain("~!18 0.05 ~!7 0.04 ~!9 0.025 ~!53").gate(14).release(0.01).adsr(0.0005, 0.05, 0, 0.01).fm(1.2, 2.76).fmdecay(0.02).fmsustain(0).hpf(300).lpf(8000);
export default song({ title: "quest-smash-c", bpm: 533.333, bars: 1, loop: false, tail: 0 }, { l0, l1, l2, l3 });
