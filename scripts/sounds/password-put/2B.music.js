import { song, sound } from "walzerjs";
// 咚一聲落進去，輕輕喀一下卡住
const l0 = sound("cajon:2 ~!59").speed("0.95 ~!59").gain("0.629 ~!59").gate(14).release(0.05).hpf(110).lpf(1500).room(0.12);
const l1 = sound("~!10 rimclick ~!49").speed("~!10 0.75 ~!49").gain("~!10 0.397 ~!49").gate(8).release(0.05).lpf(2600).room(0.12);
const l2 = sound("~!10 cajon:2 ~!49").speed("~!10 1.537 ~!49").gain("~!10 0.126 ~!49").gate(8).release(0.05).hpf(180).lpf(1300).room(0.1);
export default song({ title: "password-put-b", bpm: 400, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1, l2 });
