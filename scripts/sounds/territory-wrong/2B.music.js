import { note, song } from "walzerjs";
// 只往下一個全音，停在 D：還沒完，換對方答
const string = note("e4 d4 ~!3").sound("harp").gain("0.4 0.32 ~!3").lpf(2200).release(0.25).room(0.12);
export default song({ title: "wrong harp", bpm: 300, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { string });
