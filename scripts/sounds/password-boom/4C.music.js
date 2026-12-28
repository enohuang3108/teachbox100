import { note, song, sound } from "walzerjs";
// 舞台煙火：噗轟—
const l0 = sound("white ~!64 ~!64 ~!64 ~!7").speed("1 ~!64 ~!64 ~!64 ~!7").gain("0.6 ~!64 ~!64 ~!64 ~!7").gate(6).release(0.003).adsr(0.0005, 0.02, 0, 0.003).hpf(600).lpf(5000);
const l1 = sound("pink ~!64 ~!64 ~!64 ~!7").speed("1 ~!64 ~!64 ~!64 ~!7").gain("1 ~!64 ~!64 ~!64 ~!7").gate(160).release(0.01).adsr(0.001, 0.75, 0, 0.05).lpf(320).lpenv(3.6).lpdecay(0.5249999999999999).lpsustain(0).ftype("ladder").drive(2);
const l2 = note("c3 ~!64 ~!64 ~!64 ~!7").sound("triangle").gain("0.7 ~!64 ~!64 ~!64 ~!7").gate(44).release(0.01).adsr(0.0008, 0.2, 0, 0.01).penv(20).pdecay(0.08).lpf(300).lpenv(4.2).lpdecay(0.12).lpsustain(0).ftype("ladder").drive(2);
export default song({ title: "password-boom-c", bpm: 240, bars: 1, loop: false, tail: 0 }, { l0, l1, l2 });
