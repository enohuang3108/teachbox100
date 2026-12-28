import { song, sound } from "walzerjs";
// 木片撥過去再敲中
const l0 = sound("woodblock ~!3 woodblock ~!40").speed("0.5 ~!3 0.46 ~!40").gain("0.401 ~!3 0.505 ~!40").postgain(12.47).gate(5).release(0.05).attack(0.006).hpf(200).lpf(2000).room(0.08);
const l1 = sound("~!7 cajon:2 ~!37").speed("~!7 0.9 ~!37").gain("~!7 0.629 ~!37").gate(12).release(0.05).hpf(110).lpf(1500).room(0.12);
export default song({ title: "quest-slash-d", bpm: 533.333, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
