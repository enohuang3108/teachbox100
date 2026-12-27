import { note, song, sound } from "walzerjs";
// 很輕的木琴一點，跟按鈕同一家
const l0 = note("d5 ~!34").sound("marimba").gain("0.446 ~!34").gate(10).release(0.08).begin(0.012).attack(0.002).room(0.12);
const l1 = sound("cajon:2 ~!34").speed("1.9 ~!34").gain("0.251 ~!34").gate(5).release(0.05).hpf(180).lpf(1300).room(0.1);
export default song({ title: "memory-flip-d", bpm: 685.714, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
