import { note, song } from "walzerjs";
// 0 秒按下，0.40 秒金額彈出：木珠子連撥四下，越撥越輕；音高來回，不像賺錢也不像賠錢
const press = note("d4 ~!24").sound("marimba").begin(0.015).attack(0.002).gain(0.32).gate(0.9).release(0.1).room(0.1);
const beads = note("~!10 d6 a5 [~ d6] ~ a5 ~!10").sound("marimba").gain("~!10 0.5 0.38 [~ 0.34] ~ 0.22 ~!10").gate(0.8).release(0.06).room(0.1);
const frame = note("~!10 g4 ~!14").sound("marimba").begin(0.015).attack(0.002).gain(0.3).gate(1.2).release(0.12).room(0.1);
export default song({ title: "money abacus", bpm: 240, bars: 1, loop: false, tail: 0.2, each: (t) => t.roomsize(0.8) }, { press, beads, frame });
