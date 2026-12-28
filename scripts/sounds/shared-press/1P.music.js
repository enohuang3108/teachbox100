import { note, song } from "walzerjs";
// 1J 的身體往下移，像大塊一點的積木
const body = note("d4 ~!15").sound("marimba").begin(0.015).attack(0.002).gate(3.5).release(0.1).gain(0.5);
const top = note("d5 ~!15").sound("marimba").gate(1.2).release(0.05).gain(0.14);
export default song({ title: "wood low", bpm: 480, bars: 1, loop: false, tail: 0 }, { body, top });
