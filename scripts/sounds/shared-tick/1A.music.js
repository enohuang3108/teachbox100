import { note, song } from "walzerjs";
// 音停在 D：還懸著，要等「開始搶答」的 G 才落地
// begin 跳過錄音最前面慢慢鼓起來的一小段，才敲在拍子上
const body = note("d4").sound("marimba").begin(0.015).attack(0.002).gain(0.48).gate(0.6).release(0.12).lpf(3500).room(0.08);
// 高八度疊一點，小喇叭才聽得清楚
const top = note("d5").sound("marimba").gain(0.2).gate(0.5).release(0.1).room(0.08);
export default song({ title: "tick marimba", bpm: 600, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { body, top });
