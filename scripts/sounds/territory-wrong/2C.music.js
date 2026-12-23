import { note, song } from "walzerjs";
// 低低的鼓皮，第二下比較輕；沒有高低變化，不像在笑人
const drum = note("g3 g3 ~!3").sound("timpani").gain("0.4 0.23 ~!3").gate(0.7).release(0.1).lpf(1600).room(0.08);
const skin = note("d4 d4 ~!3").sound("marimba").begin(0.015).attack(0.002).gain("0.26 0.15 ~!3").gate(0.4).release(0.08).lpf(1600).room(0.08);
export default song({ title: "wrong drum", bpm: 300, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { drum, skin });
