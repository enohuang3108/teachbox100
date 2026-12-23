import { note, song } from "walzerjs";
// 鐵琴敲下去很快就夠大聲，拍子最清楚；D 懸著，等開始搶答的 G
const bar = note("d5").sound("vibraphone").gain(0.42).gate(0.55).release(0.12).lpf(4500).room(0.1);
const body = note("d4").sound("vibraphone").gain(0.2).gate(0.4).release(0.1).lpf(2500).room(0.1);
export default song({ title: "tick vibraphone", bpm: 600, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { bar, body });
