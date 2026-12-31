import { note, song } from "walzerjs";
// 10 格，每格 0.1 秒。最重的和弦就在選項出現那一刻，0.1 秒後高音往上帶一下
const chord = note("[g4,b4,d5] ~!9").sound("marimba").begin(0.015).attack(0.002).gain(0.5).release(0.3).room(0.12);
const lift = note("~ g5 ~!8").sound("marimba").gain(0.32).release(0.3).room(0.12);
export default song({ title: "go marimba", bpm: 240, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { chord, lift });
