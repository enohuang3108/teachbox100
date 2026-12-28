import { song, sound } from "walzerjs";
// 真的木箱被打爛的一下，收得很短
const l0 = sound("white ~!64 ~!5").speed("1 ~!64 ~!5").gain("0.8 ~!64 ~!5").gate(6).release(0.003).adsr(0.0005, 0.018, 0, 0.003).hpf(1200).lpf(8000);
const l1 = sound("snap ~!64 ~!5").speed("0.7 ~!64 ~!5").gain("0.4 ~!64 ~!5").gate(10).release(0.02).hpf(500).lpf(7000);
const l2 = sound("cajon:2 ~!64 ~!5").speed("0.95 ~!64 ~!5").gain("0.9 ~!64 ~!5").gate(18).release(0.02).hpf(120).lpf(3000).postgain(1.8);
const l3 = sound("tom ~!64 ~!5").speed("1.5 ~!64 ~!5").gain("0.35 ~!64 ~!5").gate(18).release(0.02).hpf(150).lpf(1200);
export default song({ title: "quest-smash-d", bpm: 685.714, bars: 1, loop: false, tail: 0 }, { l0, l1, l2, l3 });
