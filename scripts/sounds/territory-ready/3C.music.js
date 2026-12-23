import { note, song } from "walzerjs";
// 非洲木琴往上兩個音，像說「好，確定」
const bar = note("[g4 ~ ~ d5 ~ ~ ~ ~]").sound("balafon").gain("[0.5 ~ ~ 0.5 ~ ~ ~ ~]").gate(3).release(0.2).room(0.12);
const top = note("[g4 ~ ~ d5 ~ ~ ~ ~]").sound("xylophone_soft").gain(0.2).gate(2).release(0.15).room(0.12);
export default song({ title: "ready balafon", bpm: 480, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { bar, top });
