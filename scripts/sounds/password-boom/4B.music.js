import { note, song, sound } from "walzerjs";
// 砰！接著彩帶灑下來
const l0 = sound("white ~!64 ~!64 ~!64 ~!27").speed("1 ~!64 ~!64 ~!64 ~!27").gain("1 ~!64 ~!64 ~!64 ~!27").gate(6).release(0.003).adsr(0.0005, 0.018, 0, 0.003).hpf(1000).lpf(8000);
const l1 = sound("pink ~!64 ~!64 ~!64 ~!27").speed("1 ~!64 ~!64 ~!64 ~!27").gain("0.6 ~!64 ~!64 ~!64 ~!27").gate(70).release(0.01).adsr(0.001, 0.3, 0, 0.05).lpf(300).lpenv(4.2).lpdecay(0.21).lpsustain(0).ftype("ladder").drive(2);
const l2 = note("c3 ~!64 ~!64 ~!64 ~!27").sound("sawtooth").gain("1 ~!64 ~!64 ~!64 ~!27").gate(36).release(0.01).adsr(0.0008, 0.16, 0, 0.01).penv(30).pdecay(0.06).lpf(300).lpenv(4.2).lpdecay(0.096).lpsustain(0).ftype("ladder").drive(3);
const l3 = note("~!32 d6 ~!20 g6 ~!13 b5 ~!16 a6 ~!18 d6 ~!15 e6 ~!15 g5 ~!18 b5 ~!64 ~").sound("sine").gain("~!32 0.09 ~!20 0.072 ~!13 0.058 ~!16 0.046 ~!18 0.037 ~!15 0.029 ~!15 0.024 ~!18 0.019 ~!64 ~").gate(18).release(0.01).adsr(0.0005, 0.07, 0, 0.01).fm(1, 2).fmdecay(0.02).fmsustain(0).hpf(300).lpf(8000);
export default song({ title: "password-boom-b", bpm: 218.182, bars: 1, loop: false, tail: 0 }, { l0, l1, l2, l3 });
