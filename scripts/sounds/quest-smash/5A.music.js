import { note, song, sound } from "walzerjs";
// 砰！又重又乾脆
const l0 = sound("white ~!64 ~!15").speed("1 ~!64 ~!15").gain("1 ~!64 ~!15").gate(6).release(0.003).adsr(0.0005, 0.02, 0, 0.003).hpf(900).lpf(7000);
const l1 = sound("rim ~!64 ~!15").speed("0.8 ~!64 ~!15").gain("0.4 ~!64 ~!15").gate(10).release(0.02).hpf(300);
const l2 = note("c3 ~!64 ~!15").sound("sawtooth").gain("1 ~!64 ~!15").gate(26).release(0.01).adsr(0.0008, 0.11, 0, 0.01).penv(28).pdecay(0.045).lpf(320).lpenv(4.4).lpdecay(0.066).lpsustain(0).ftype("ladder").drive(3);
const l3 = note("g3 ~!64 ~!15").sound("sine").gain("0.35 ~!64 ~!15").gate(28).release(0.01).adsr(0.001, 0.11, 0, 0.01).penv(12).pdecay(0.04);
export default song({ title: "quest-smash-a", bpm: 600, bars: 1, loop: false, tail: 0 }, { l0, l1, l2, l3 });
