import { note, song } from "walzerjs";
// 像鐘聲四個音往上，停在大和弦
const l0 = note("g4 ~!21 d5 ~!21 b4 ~!21 [g4,b4,d5,g5] ~!64 ~!64 ~!45").sound("marimba").gain("0.315 ~!21 0.354 ~!21 0.354 ~!21 0.446 ~!64 ~!64 ~!45").gate(60).release(0.35).begin(0.012).attack(0.002).room(0.12);
const l1 = note("~!64 ~!2 [g4,d5] ~!64 ~!64 ~!45").sound("vibraphone").gain("~!64 ~!2 0.112 ~!64 ~!64 ~!45").gate(110).release(0.4).lpf(4000).room(0.2);
const l2 = note("~!64 ~!2 g3 ~!64 ~!64 ~!45").sound("marimba").gain("~!64 ~!2 0.281 ~!64 ~!64 ~!45").gate(60).release(0.3).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "password-unlock-a", bpm: 100, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1.2) }, { l0, l1, l2 });
