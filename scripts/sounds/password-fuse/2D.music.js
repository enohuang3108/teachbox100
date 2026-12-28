import { note, song, sound } from "walzerjs";
// 喀，帶一點木琴，懸著
const l0 = sound("rimclick ~!34").speed("1 ~!34").gain("0.5 ~!34").gate(5).release(0.05).lpf(2600).room(0.12);
const l1 = sound("cajon:2 ~!34").speed("2.05 ~!34").gain("0.158 ~!34").gate(5).release(0.05).hpf(180).lpf(1300).room(0.1);
const l2 = note("a4 ~!34").sound("marimba").gain("0.397 ~!34").gate(10).release(0.08).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "password-fuse-d", bpm: 685.714, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1, l2 });
