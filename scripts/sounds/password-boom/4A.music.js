import { note, song, sound } from "walzerjs";
// 轟！從亮沉到底，一團收掉
const l0 = sound("white ~!64 ~!64 ~!51").speed("1 ~!64 ~!64 ~!51").gain("1 ~!64 ~!64 ~!51").gate(6).release(0.003).adsr(0.0005, 0.02, 0, 0.003).hpf(800).lpf(8000);
const l1 = sound("pink ~!64 ~!64 ~!51").speed("1 ~!64 ~!64 ~!51").gain("0.9 ~!64 ~!64 ~!51").gate(130).release(0.01).adsr(0.001, 0.6, 0, 0.05).lpf(260).lpenv(4.2).lpdecay(0.42).lpsustain(0).ftype("ladder").drive(2);
const l2 = note("a2 ~!64 ~!64 ~!51").sound("sawtooth").gain("1 ~!64 ~!64 ~!51").gate(64).release(0.01).adsr(0.0008, 0.3, 0, 0.01).penv(34).pdecay(0.09).lpf(300).lpenv(4).lpdecay(0.18).lpsustain(0).ftype("ladder").drive(3);
export default song({ title: "password-boom-a", bpm: 266.667, bars: 1, loop: false, tail: 0 }, { l0, l1, l2 });
