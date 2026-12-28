import { note, song, sound } from "walzerjs";
// 石頭喀，洞裡輕輕回一聲
const l0 = sound("rimclick ~!64 ~!15").speed("0.6 ~!64 ~!15").gain("0.9 ~!64 ~!15").gate(12).release(0.02).lpf(3600);
const l1 = sound("cajon:2 ~!64 ~!15").speed("1.5 ~!64 ~!15").gain("0.3 ~!64 ~!15").gate(10).release(0.02).hpf(180).lpf(1300);
const l2 = sound("white ~!64 ~!15").speed("1 ~!64 ~!15").gain("0.25 ~!64 ~!15").gate(6).release(0.003).adsr(0.0005, 0.012, 0, 0.003).hpf(1200).lpf(5000);
const l3 = note("~!10 g4 ~!64 ~!5").sound("marimba").gain("~!10 0.05 ~!64 ~!5").gate(30).release(0.12);
export default song({ title: "password-put-d", bpm: 600, bars: 1, loop: false, tail: 0 }, { l0, l1, l2, l3 });
