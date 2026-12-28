import { note, song, sound } from "walzerjs";
// 小一點的石頭：答！
const l0 = sound("rimclick ~!49").speed("0.95 ~!49").gain("0.8 ~!49").gate(10).release(0.02).lpf(4500);
const l1 = note("a4 ~!49").sound("sine").gain("0.3 ~!49").gate(11).release(0.01).adsr(0.0005, 0.035, 0, 0.01).fm(3, 1.58).fmdecay(0.02).fmsustain(0).hpf(300).lpf(5000);
export default song({ title: "password-put-c", bpm: 960, bars: 1, loop: false, tail: 0 }, { l0, l1 });
