import { note, song } from "walzerjs";
// 答對音是 G B D，這裡木琴和低八度的豎琴一起彈，最後停在 D，沒有「贏了」的結尾
const wood = note("g4 ~!2 b4 ~!2 d5 ~!33").sound("marimba").begin(0.015).attack(0.002).gain("0.48 ~!2 0.42 ~!2 0.48 ~!33").release(0.4).room(0.18);
const strings = note("g3 ~!2 b3 ~!2 [d4,a4,d5]@20 ~!14").sound("harp").gain("0.42 ~!2 0.38 ~!2 0.4@20 ~!14").release(0.8).room(0.18);
const low = note("[g3,d4] ~!39").sound("marimba").begin(0.015).attack(0.002).gain(0.3).release(0.3).room(0.18);
const answer = note("~!14 a5 ~!3 d6 ~!21").sound("kalimba_tanzania").gain("~!14 0.16 ~!3 0.14 ~!21").release(0.4).room(0.25);
export default song({ title: "tie unison", bpm: 120, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1.4).roomlp(4500) }, { wood, strings, low, answer });
