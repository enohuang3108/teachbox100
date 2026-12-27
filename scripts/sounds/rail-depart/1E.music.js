import { song, sound } from "walzerjs";
// 嗚嗚——！兩聲，第二聲拉長
const l0 = sound("trainwhistle:2 ~!64 ~!64 ~!51").speed("0.63 ~!64 ~!64 ~!51").gain("0.8 ~!64 ~!64 ~!51").postgain(15.699).gate(26).release(0.16).begin(0.09).attack(0.012).hpf(280).lpf(2200).room(0.25);
const l1 = sound("~!38 trainwhistle:2 ~!64 ~!64 ~!13").speed("~!38 0.63 ~!64 ~!64 ~!13").gain("~!38 0.8 ~!64 ~!64 ~!13").postgain(15.699).gate(95).release(0.16).begin(0.09).attack(0.012).hpf(280).lpf(2200).room(0.25);
export default song({ title: "rail-connect-a", bpm: 133.333, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1.3) }, { l0, l1 });
