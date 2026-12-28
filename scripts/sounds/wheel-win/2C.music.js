import { note, song } from "walzerjs";
// 同一個音很快三下，打開成和弦
const l0 = note("d5 ~!8 d5 ~!8 d5 ~!13 [g4,b4,e5] ~!17 [g4,d5,g5] ~!64 ~!25").sound("marimba").gain("0.281 ~!8 0.281 ~!8 0.315 ~!13 0.397 ~!17 0.446 ~!64 ~!25").gate(40).release(0.28).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "wheel-win-c", bpm: 171.429, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.9) }, { l0 });
