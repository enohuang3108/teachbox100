import { note, song, sound } from "walzerjs";
// 咚一聲，木琴一路滾下來
const l0 = sound("tom ~!64 ~!64 ~!11").speed("1.15 ~!64 ~!64 ~!11").gain("0.354 ~!64 ~!64 ~!11").gate(30).release(0.14).hpf(150).lpf(1100).room(0.14);
const l1 = note("~!16 g5 ~!9 e5 ~!10 d5 ~!11 b4 ~!12 g4 ~!15 d4 ~!61").sound("marimba").gain("~!16 0.199 ~!9 0.223 ~!10 0.223 ~!11 0.251 ~!12 0.251 ~!15 0.315 ~!61").gate(14).release(0.13).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "rail-crash-b", bpm: 171.429, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.9) }, { l0, l1 });
