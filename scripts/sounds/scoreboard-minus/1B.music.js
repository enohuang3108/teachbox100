import { note, song } from "walzerjs";
// 木琴一個低音
const l0 = note("d4 ~!39").sound("marimba").gain("0.446 ~!39").gate(15).release(0.1).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "scoreboard-minus-b", bpm: 600, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0 });
