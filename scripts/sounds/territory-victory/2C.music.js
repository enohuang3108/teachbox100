import { note, song, sound } from "walzerjs";
// 30 格，每格 0.1 秒。0 秒旗子、0.3 秒布條，接著一高一低蹦上去，1.5 秒大家一起收
const drum = sound("bassDrum ~!2 bassDrum ~!11 bassDrum ~!14").gain("0.26 ~!2 0.16 ~!11 0.28 ~!14").room(0.18);
const flag = note("[g3,d4,g4] ~!29").sound("marimba").begin(0.015).attack(0.002).gain(0.44).release(0.25).room(0.18);
const tune = note("~!3 g5 ~ b5 g5 ~ d6 b5 ~ e6 d6 ~ ~ [b5,d6,g6] ~!14").sound("marimba").gain("~!3 0.5 ~ 0.4 0.34 ~ 0.42 0.36 ~ 0.44 0.4 ~ ~ 0.5 ~!14").release(0.25).room(0.18);
const steps = note("~!3 [g3,b3] ~!2 d4 ~!2 [g3,b3] ~!2 d4 ~!2 [g3,d4,g4] ~!14").sound("marimba").begin(0.015).attack(0.002).gain("~!3 0.44 ~!2 0.34 ~!2 0.38 ~!2 0.36 ~!2 0.46 ~!14").release(0.15).room(0.18);
const claps = sound("~!3 snap ~!5 snap ~!5 snap ~!14").gain("~!3 0.2 ~!5 0.16 ~!5 0.22 ~!14").lpf(6000).room(0.18);
const last = note("~!15 [g3,d4,g4,b4,d5]@12 ~!3").sound("grand").gain(0.42).release(0.8).room(0.22);
const ring = note("~!15 [g4 d5 g5 b5] ~!14").sound("harp").gain(0.34).release(1).room(0.25);
export default song({ title: "victory parade", bpm: 80, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1.6).roomlp(5000) }, { drum, flag, tune, steps, claps, last, ring });
