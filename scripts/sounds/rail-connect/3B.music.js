import { song, sound } from "walzerjs";
// 嗚、嗚、嗚——三聲，最有「通了」的感覺
const l0 = sound("trainwhistle:2 ~!31 trainwhistle:2 ~!64 ~!64 ~!39").speed("0.63 ~!31 0.63 ~!64 ~!64 ~!39").gain("0.8 ~!31 0.8 ~!64 ~!64 ~!39").postgain(15.699).gate(20).release(0.16).begin(0.09).attack(0.012).hpf(280).lpf(2200).room(0.25);
const l1 = sound("~!64 trainwhistle:2 ~!64 ~!64 ~!7").speed("~!64 0.63 ~!64 ~!64 ~!7").gain("~!64 0.8 ~!64 ~!64 ~!7").postgain(15.699).gate(90).release(0.16).begin(0.09).attack(0.012).hpf(280).lpf(2200).room(0.25);
export default song({ title: "rail-connect-b", bpm: 120, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1.3) }, { l0, l1 });
