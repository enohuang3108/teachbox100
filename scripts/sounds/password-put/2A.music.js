import { song, sound } from "walzerjs";
// 石頭喀一聲卡進洞，比下棋重
const l0 = sound("rimclick ~!49").speed("0.55 ~!49").gain("0.792 ~!49").gate(14).release(0.05).lpf(2600).room(0.12);
const l1 = sound("cajon:2 ~!49").speed("1.127 ~!49").gain("0.251 ~!49").gate(14).release(0.05).hpf(180).lpf(1300).room(0.1);
const l2 = sound("cajon:2 ~!49").speed("0.9 ~!49").gain("0.446 ~!49").gate(14).release(0.05).hpf(110).lpf(1500).room(0.12);
export default song({ title: "password-put-a", bpm: 480, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1, l2 });
