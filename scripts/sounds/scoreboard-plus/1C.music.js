import { note, song } from "walzerjs";
// 木琴往上小小跳一步
const l0 = note("g4 ~!5 d5 ~!33").sound("marimba").gain("0.446 ~!5 0.446 ~!33").gate(14).release(0.1).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "scoreboard-plus-c", bpm: 600, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0 });
