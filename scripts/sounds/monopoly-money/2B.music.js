import { note, song } from "walzerjs";
const press = note("[g3,d4] ~!24").sound("marimba").begin(0.015).attack(0.002).gain(0.3).gate(0.9).release(0.1).room(0.1);
const bell = note("~!10 d5@8 ~!7").sound("tubularBells").gain(0.4).hpf(400).release(0.4).room(0.12);
const top = note("~!10 d6 ~!14").sound("marimba").gain(0.16).release(0.15).room(0.12);
export default song({ title: "money bell", bpm: 240, bars: 1, loop: false, tail: 0.2, each: (t) => t.roomsize(0.8) }, { press, bell, top });
