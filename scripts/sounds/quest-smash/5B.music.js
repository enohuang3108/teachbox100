import { note, song, sound } from "walzerjs";
// 重擊，接著「啵」一聲炸開
const l0 = sound("white ~!51 white ~!47").speed("1 ~!51 1 ~!47").gain("1 ~!51 0.18 ~!47").gate(6).release(0.003).adsr(0.0005, 0.018, 0, 0.003).hpf(900).lpf(7000);
const l1 = note("c3 ~!51 g3 ~!47").sound("sawtooth").gain("1 ~!51 0.22 ~!47").gate(24).release(0.01).adsr(0.0008, 0.1, 0, 0.01).penv(26).pdecay(0.04).lpf(320).lpenv(4.3).lpdecay(0.06).lpsustain(0).ftype("ladder").drive(3);
const l2 = note("~!52 g4 ~!47").sound("sine").gain("~!52 0.12 ~!47").gate(18).release(0.01).adsr(0.0005, 0.07, 0, 0.01).fm(2, 1.41).fmdecay(0.02).fmsustain(0).hpf(300).lpf(8000);
export default song({ title: "quest-smash-b", bpm: 480, bars: 1, loop: false, tail: 0 }, { l0, l1, l2 });
