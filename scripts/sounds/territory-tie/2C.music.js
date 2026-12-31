import { note, song } from "walzerjs";
// 40 格，每格 0.05 秒。0 秒鋼琴是一隊，0.5 秒鐵琴和豎琴是另一隊，同一個和弦、一樣大；1.0 秒最後一起輕輕收
const one = note("[g3,d4,a4,d5]@12 ~!28").sound("grand").gain(0.62).release(0.6).room(0.2);
const wood = note("[g4,d5] ~!39").sound("marimba").gain(0.36).release(0.3).room(0.2);
const two = note("~!10 [g3,d4,a4,d5]@12 ~!18").sound("vibraphone").gain(0.17).release(0.6).lpf(5000).room(0.2);
const strings = note("~!10 [g3,d4,a4,d5]@12 ~!18").sound("harp").gain(0.2).release(0.6).room(0.2);
const both = note("~!20 [d4,g4,d5]@16 ~!4").sound("grand").gain(0.22).release(0.5).room(0.2);
const top = note("~!20 a5 ~!19").sound("marimba").gain(0.16).release(0.4).room(0.2);
export default song({ title: "tie two chords", bpm: 120, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1.4).roomlp(4500) }, { one, wood, two, strings, both, top });
