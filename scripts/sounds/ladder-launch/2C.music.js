import { song, sound } from "walzerjs";
// 喀一聲放開，木片一路響上去
const l0 = sound("rimclick ~!64 ~!25").speed("0.75 ~!64 ~!25").gain("0.792 ~!64 ~!25").gate(10).release(0.05).lpf(2600).room(0.12);
const l1 = sound("cajon:2 ~!64 ~!25").speed("1.537 ~!64 ~!25").gain("0.251 ~!64 ~!25").gate(10).release(0.05).hpf(180).lpf(1300).room(0.1);
const l2 = sound("~!12 woodblock ~!8 woodblock ~!7 woodblock ~!6 woodblock ~!5 woodblock ~!5 woodblock ~!4 woodblock ~!36").speed("~!12 0.38 ~!8 0.405 ~!7 0.43 ~!6 0.455 ~!5 0.48 ~!5 0.505 ~!4 0.53 ~!36").gain("~!12 0.45 ~!8 0.374 ~!7 0.311 ~!6 0.259 ~!5 0.215 ~!5 0.179 ~!4 0.149 ~!36").postgain(12.47).gate(7).release(0.05).attack(0.006).hpf(200).lpf(2000).room(0.08);
export default song({ title: "ladder-launch-c", bpm: 266.667, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1, l2 });
