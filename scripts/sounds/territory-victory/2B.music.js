import { note, saw, song, sound } from "walzerjs";
// 60 格，每格 0.05 秒。0 秒旗子、0.3 秒布條、1.5 秒全部一起收，餘音留到 3 秒
const drum = sound("bassDrum ~!5 bassDrum ~!23 bassDrum ~!29").gain("0.3 ~!5 0.2 ~!23 0.34 ~!29").room(0.2);
const skin = note("g3 ~!5 d3 ~!23 g3 ~!29").sound("timpani").gain("0.4 ~!5 0.38 ~!23 0.44 ~!29").room(0.2);
const thud = note("[g3,d4] ~!5 [d4,g4] ~!53").sound("marimba").begin(0.015).attack(0.002).gain("0.45 ~!5 0.45 ~!53").release(0.3).room(0.2);
const crash = sound("~!6 crash ~!53").gain(0.12).lpf(6000).room(0.2);
const roll = note("~!7 [g4,b4,d5]!23 ~!30").sound("marimba").gain(saw.fast(2).range(0.05, 0.5)).release(0.08).room(0.15);
const rumble = note("~!18 d3@12 ~!30").sound("timpaniRoll").attack(0.5).gain(0.3).release(0.1).room(0.2);
const bell = note("~!30 [g4,d5]@20 ~!10").sound("tubularBells").gain(0.42).release(1).room(0.25);
const last = note("~!30 [g3,d4,g4,b4,g5] ~!29").sound("marimba").gain(0.52).release(0.6).room(0.2);
export default song({ title: "victory drums", bpm: 80, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(2).roomlp(4500) }, { drum, skin, thud, crash, roll, rumble, bell, last });
