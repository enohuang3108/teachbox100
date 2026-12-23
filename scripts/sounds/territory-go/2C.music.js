import { note, song } from "walzerjs";
// 跟倒數同一把鐵琴：和弦敲下去，0.12 秒後跳到高八度的 G
const chord = note("[g4,b4,d5] ~!7").sound("vibraphone").gain(0.36).gate(3).release(0.35).lpf(5000).room(0.14);
const low = note("g3 ~!7").sound("vibraphone").gain(0.2).gate(1.5).release(0.2).lpf(2500).room(0.14);
const up = note("~ g5 ~!6").sound("marimba").gain(0.42).release(0.35).room(0.14);
export default song({ title: "go vibraphone", bpm: 240, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { chord, low, up });
