import { note, song, sound } from "walzerjs";
// 唰啪！刀光一閃，又亮又短
const l0 = sound("white ~!59").speed("1 ~!59").gain("0.9 ~!59").gate(6).release(0.003).adsr(0.0005, 0.014, 0, 0.003).hpf(1800).lpf(9000);
const l1 = note("a3 ~!59").sound("sawtooth").gain("0.5 ~!59").gate(16).release(0.01).adsr(0.0008, 0.06, 0, 0.01).penv(24).pdecay(0.03).lpf(350).lpenv(4.2).lpdecay(0.036).lpsustain(0).ftype("ladder").drive(2);
const l2 = sound("~!2 pink ~!57").speed("~!2 1 ~!57").gain("~!2 0.12 ~!57").gate(18).release(0.01).adsr(0.002, 0.07, 0, 0.01).bpf(5200, 1.5).bpenv(-1.6).bpdecay(0.07).bpsustain(0);
export default song({ title: "quest-slash-a", bpm: 800, bars: 1, loop: false, tail: 0 }, { l0, l1, l2 });
