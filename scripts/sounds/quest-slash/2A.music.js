import { song, sound } from "walzerjs";
// 照原本那聲：短、沉、俐落
const l0 = sound("cajon:2 ~!34").speed("0.85 ~!34").gain("0.629 ~!34").gate(10).release(0.05).hpf(110).lpf(1500).room(0.12);
const l1 = sound("tom ~!34").speed("1.5 ~!34").gain("0.223 ~!34").gate(8).release(0.14).hpf(150).lpf(800).room(0.14);
export default song({ title: "quest-slash-a", bpm: 685.714, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
