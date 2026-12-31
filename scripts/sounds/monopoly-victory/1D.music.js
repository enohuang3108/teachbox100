import { note, sound, song } from "walzerjs";
// 第一名的台子升起那一刻大家一起敲最高的和弦，接著音一個一個往下灑，像紙屑落下來，最後落在主音
const boom = sound("bassDrum ~!29").gain(0.18).hpf(170).room(0.18);
const big = note("[g3,d4,g4,b4,d5]@14 ~!16").sound("grand").gain(0.46).release(0.8).room(0.22);
const wood = note("[g4,b4,d5,g5] ~!29").sound("marimba").begin(0.012).attack(0.002).gain(0.46).release(0.3).room(0.18);
const ring = note("[g4 d5 g5 b5] ~!29").sound("harp").gain(0.34).release(1).room(0.25);
const fall = note("~!3 g6 ~ e6 d6 ~ b5 ~ a5 g5 ~ e5 ~ [d5,g5] ~!14").sound("marimba").gain("~!3 0.4 ~ 0.34 0.34 ~ 0.3 ~ 0.28 0.28 ~ 0.26 ~ 0.4 ~!14").release(0.25).room(0.2);
const glow = note("~!15 [g4,b4,d5]@10 ~!5").sound("vibraphone").gain(0.16).release(0.8).lpf(4500).room(0.25);
export default song({ title: "champion confetti", bpm: 80, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1.6).roomlp(5000) }, { boom, big, wood, ring, fall, glow });
