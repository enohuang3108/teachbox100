import { note, song } from "walzerjs";
// 六個音擠在不到 0.1 秒裡，聽起來是一下「唰」；底下的木頭叩跟倒數同一塊
const sweep = note("[g3 d4 g4 b4 d5 g5 ~ ~] ~!9").sound("harp").gain("[0.38 0.34 0.32 0.32 0.32 0.32 ~ ~] ~!9").release(0.4).room(0.15);
const body = note("g4 ~!9").sound("marimba").begin(0.015).attack(0.002).gain(0.5).gate(0.5).release(0.1).room(0.1);
const knock = note("g5 ~!9").sound("marimba").gain(0.36).gate(0.2).release(0.04).room(0.1);
export default song({ title: "go harp", bpm: 240, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { sweep, body, knock });
