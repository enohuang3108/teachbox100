import { note, song } from "walzerjs";
// 低、短，三塊每 0.15 秒疊一次也不糊
const block = note("[g3,d4]").sound("marimba").begin(0.015).attack(0.002).gain(0.42).gate(0.24).release(0.06).lpf(2500).room(0.06);
const edge = note("[g4,d6]").sound("marimba").gain("[0.2,0.12]").gate(0.2).release(0.04).room(0.06);
export default song({ title: "tile block", bpm: 720, bars: 1, loop: false, tail: 0.05, each: (t) => t.roomsize(0.8) }, { block, edge });
