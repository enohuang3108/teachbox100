import { note, song } from "walzerjs";
// 木琴兩個音往上，請下一位
const l0 = note("d5 ~!10 g5 ~!48").sound("marimba").gain("0.354 ~!10 0.446 ~!48").gate(20).release(0.15).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "ladder-turn-a", bpm: 400, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0 });
