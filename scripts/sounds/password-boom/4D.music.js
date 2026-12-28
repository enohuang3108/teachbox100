import { note, song, sound } from "walzerjs";
// 卡通爆炸：砰！嗡一下彈開
const l0 = sound("white ~!64 ~!64 ~!11").speed("1 ~!64 ~!64 ~!11").gain("1 ~!64 ~!64 ~!11").gate(6).release(0.003).adsr(0.0005, 0.016, 0, 0.003).hpf(900).lpf(8000);
const l1 = sound("pink ~!64 ~!64 ~!11").speed("1 ~!64 ~!64 ~!11").gain("0.5 ~!64 ~!64 ~!11").gate(60).release(0.01).adsr(0.001, 0.25, 0, 0.05).lpf(300).lpenv(4.4).lpdecay(0.175).lpsustain(0).ftype("ladder").drive(2);
const l2 = note("c3 ~!64 ~!64 ~!11").sound("sawtooth").gain("1 ~!64 ~!64 ~!11").gate(32).release(0.01).adsr(0.0008, 0.14, 0, 0.01).penv(30).pdecay(0.05).lpf(300).lpenv(4.2).lpdecay(0.084).lpsustain(0).ftype("ladder").drive(3);
const l3 = note("~!6 g3 ~!64 ~!64 ~!5").sound("triangle").gain("~!6 0.25 ~!64 ~!64 ~!5").gate(72).release(0.01).adsr(0.01, 0.32, 0, 0.02).penv(12).pdecay(0.3).vib(14, 0.7);
export default song({ title: "password-boom-d", bpm: 342.857, bars: 1, loop: false, tail: 0 }, { l0, l1, l2, l3 });
