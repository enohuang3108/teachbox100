import { song, sound } from "walzerjs";
// 木片輕輕碰一下
const l0 = sound("woodblock ~!29").speed("0.45 ~!29").gain("0.8 ~!29").postgain(12.47).gate(10).release(0.05).attack(0.006).hpf(200).lpf(2000).room(0.08);
export default song({ title: "ladder-load-c", bpm: 800, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0 });
