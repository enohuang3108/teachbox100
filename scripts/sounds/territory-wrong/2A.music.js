import { note, song } from "walzerjs";
// 同一個音，第二下比較輕，不往下掉才不像在笑人；0.5 秒前收完，後面土地會落下
const wood = note("d4 d4 ~!3").sound("marimba").begin(0.015).attack(0.002).gain("0.45 0.28 ~!3").lpf(1500).gate(0.6).release(0.1).room(0.08);
const top = note("d5 d5 ~!3").sound("marimba").gain("0.14 0.08 ~!3").lpf(1800).gate(0.4).release(0.08).room(0.08);
export default song({ title: "wrong knock", bpm: 300, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { wood, top });
