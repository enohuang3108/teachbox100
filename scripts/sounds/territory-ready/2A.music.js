import { note, song } from "walzerjs";
// G 和 D 疊在一起，沒有高興也沒有難過，就是「收到」
const wood = note("[g4,d5]").sound("marimba").begin(0.015).attack(0.002).gain(0.45).gate(0.5).release(0.15).room(0.1);
export default song({ title: "ready marimba", bpm: 480, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { wood });
