import { note, song } from "walzerjs";
// G 和 D 很快撥開，像用手指撥一下弦：收到了
const string = note("[g4 d5 ~ ~ ~ ~] ~").sound("harp").gain("[0.42 0.4 ~ ~ ~ ~] ~").release(0.3).lpf(4000).room(0.12);
const wood = note("g4 ~").sound("marimba").begin(0.015).attack(0.002).gain(0.14).gate(0.4).release(0.1).room(0.12);
export default song({ title: "ready harp", bpm: 480, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { string, wood });
