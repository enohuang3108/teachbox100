import { note, song } from "walzerjs";
// 學校鐘聲的四個音，最後落在主音。一小節 2 秒，32 格，每格 0.0625 秒
const tune = note("d5 ~!4 a5 ~!4 b5 ~!4 g5 ~!16").sound("marimba").begin(0.012).attack(0.002).velocity("0.8 ~!4 0.85 ~!4 0.9 ~!4 1 ~!16").gate("5 ~!4 5 ~!4 5 ~!4 6 ~!16").release(0.38).gain(0.45).room(0.1);
const ring = note("~!5 a5 ~!4 b5 ~!4 g5 ~!16").sound("vibraphone").gate("~!5 5 ~!4 5 ~!4 6 ~!16").release(0.38).lpf(4200).gain(0.12).room(0.1);
const low = note("~!15 [g4,d5] ~!16").sound("marimba").begin(0.015).attack(0.002).gate(6).release(0.38).gain(0.26).room(0.1);
export default song({ title: "timer school bell", bpm: 120, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { tune, ring, low });
