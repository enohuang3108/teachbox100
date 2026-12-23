import { note, song } from "walzerjs";
// 40 格，每格 0.05 秒。0 秒紙屑噴開；0.3 和 0.45 秒兩種琴各敲同一個音，代表兩隊一樣好
const wood = note("[g4,a4,d5] ~!39").sound("marimba").begin(0.015).attack(0.002).gain(0.46).release(0.5).room(0.18);
const strings = note("[g3,d4,a4]@20 ~!20").sound("harp").gain(0.36).release(0.6).room(0.18);
const blue = note("~!6 d5 ~!33").sound("marimba").gain(0.4).release(0.3).room(0.18);
const red = note("~!9 d5 ~!30").sound("kalimba_tanzania").gain(0.34).release(0.3).lpf(4000).room(0.18);
const paper = note("~!13 d6 ~!2 a5 ~ e6 ~!3 g5 ~!2 d6 ~!4 a5 ~!10").sound("kalimba_tanzania").gain("~!13 0.2 ~!2 0.18 ~ 0.16 ~!3 0.14 ~!2 0.11 ~!4 0.08 ~!10").release(0.4).room(0.25);
export default song({ title: "tie together", bpm: 120, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1.4).roomlp(4500) }, { wood, strings, blue, red, paper });
