import { song, sound } from "walzerjs";
// 叩一聲落進去，喀、喀滾停
const l0 = sound("cajon:2 ~!59").speed("1.2 ~!59").gain("0.629 ~!59").gate(14).release(0.05).hpf(110).lpf(1500).room(0.12);
const l1 = sound("~!11 rimclick ~!7 rimclick ~!40").speed("~!11 0.9 ~!7 0.95 ~!40").gain("~!11 0.397 ~!7 0.223 ~!40").gate(6).release(0.05).lpf(2600).room(0.12);
const l2 = sound("~!11 cajon:2 ~!7 cajon:2 ~!40").speed("~!11 1.845 ~!7 1.947 ~!40").gain("~!11 0.126 ~!7 0.071 ~!40").gate(6).release(0.05).hpf(180).lpf(1300).room(0.1);
export default song({ title: "ladder-finish-a", bpm: 400, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1, l2 });
