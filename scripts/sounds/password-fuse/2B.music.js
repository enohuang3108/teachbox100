import { note, song } from "walzerjs";
// 木琴低音敲一下，跟倒數同一家
const l0 = note("d4 ~!34").sound("marimba").gain("0.446 ~!34").gate(12).release(0.08).begin(0.012).attack(0.002).room(0.12);
const l1 = note("d5 ~!34").sound("marimba").gain("0.177 ~!34").gate(8).release(0.06).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "password-fuse-b", bpm: 685.714, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
