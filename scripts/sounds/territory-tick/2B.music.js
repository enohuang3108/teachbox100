import { note, song } from "walzerjs";
// 很短，幾乎聽不出音高，像敲木魚；最上面那點高音是敲下去的聲音
const body = note("d4").sound("marimba").begin(0.015).attack(0.002).gain(0.5).gate(0.25).release(0.05).room(0.1);
const knock = note("d6").sound("marimba").gain(0.13).gate(0.2).release(0.04).room(0.1);
export default song({ title: "tick knock", bpm: 600, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { body, knock });
