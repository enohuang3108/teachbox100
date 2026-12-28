import { note, song, sound } from "walzerjs";
// 卡通一拳：啪！圓圓的
const l0 = sound("white ~!59").speed("1 ~!59").gain("0.8 ~!59").gate(6).release(0.003).adsr(0.0005, 0.013, 0, 0.003).hpf(900).lpf(6000);
const l1 = note("e3 ~!59").sound("triangle").gain("0.8 ~!59").gate(19).release(0.01).adsr(0.0008, 0.075, 0, 0.01).penv(22).pdecay(0.04).lpf(260).lpenv(4).lpdecay(0.045).lpsustain(0).ftype("ladder").drive(3);
const l2 = sound("snap ~!59").speed("0.8 ~!59").gain("0.35 ~!59").gate(10).release(0.02).hpf(500).lpf(6000);
export default song({ title: "quest-slash-c", bpm: 800, bars: 1, loop: false, tail: 0 }, { l0, l1, l2 });
