import { song, sound } from "walzerjs";
// 木片撥三下，跟轉盤同一種木頭
const l0 = sound("woodblock ~!4 woodblock ~!4 woodblock ~!19 woodblock ~!4 woodblock ~!4 woodblock ~!19 woodblock ~!4 woodblock ~!4 woodblock ~!29").speed("0.42 ~!4 0.4 ~!4 0.36 ~!19 0.42 ~!4 0.4 ~!4 0.36 ~!19 0.42 ~!4 0.4 ~!4 0.36 ~!29").gain("0.505 ~!4 0.635 ~!4 0.8 ~!19 0.505 ~!4 0.635 ~!4 0.8 ~!19 0.505 ~!4 0.635 ~!4 0.8 ~!29").postgain(12.47).gate(9).release(0.05).attack(0.006).hpf(200).lpf(2000).room(0.08);
const l1 = sound("~!10 cajon:2 ~!29 cajon:2 ~!29 cajon:2 ~!29").speed("~!10 1.6 ~!29 1.6 ~!29 1.6 ~!29").gain("~!10 0.223 ~!29 0.223 ~!29 0.223 ~!29").gate(8).release(0.05).hpf(110).lpf(1500).room(0.12);
export default song({ title: "gacha-turn-c", bpm: 240, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
