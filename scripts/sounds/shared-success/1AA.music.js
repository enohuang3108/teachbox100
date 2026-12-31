import { note, song } from "walzerjs";
// 同一個音很快三下，跳到和弦，再往上補一個音
const taps = note("d5 ~ d5 ~ d5 ~!27").sound("marimba").velocity("0.6 ~ 0.65 ~ 0.75 ~!27").gate(1).release(0.06).gain(0.42).room(0.06);
const hit = note("~!6 [g4,b4,e5] ~!25").sound("marimba").begin(0.015).attack(0.002).gate(5).release(0.2).gain(0.4).room(0.1);
const top = note("~!11 [g4,d5,g5] ~!20").sound("marimba").begin(0.015).attack(0.002).gate(10).release(0.5).gain(0.42).room(0.12);
export default song({ title: "success fanfare", bpm: 120, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { taps, hit, top });
