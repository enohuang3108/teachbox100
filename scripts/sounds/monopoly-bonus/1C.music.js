import { note, song } from "walzerjs";
const bed = note("[d4,g4,b4]@14 ~!16").sound("vibraphone").gate(1).release(0.5).lpf(4000).gain(0.22).room(0.2);
const hit = note("[g4,d5] ~!29").sound("marimba").begin(0.012).attack(0.002).gate(3).release(0.2).gain(0.3).room(0.1);
const coins = note("e5 ~ g5 ~!27").sound("marimba").gate(2).release(0.25).gain("0.4 ~ 0.46 ~!27").room(0.14);
export default song({ title: "bonus coins", bpm: 160, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1) }, { bed, hit, coins });
