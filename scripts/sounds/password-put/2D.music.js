import { song, sound } from "walzerjs";
// 只有低低一聲咚
const l0 = sound("cajon:2 ~!49").speed("0.8 ~!49").gain("0.629 ~!49").gate(20).release(0.05).hpf(110).lpf(1500).room(0.12);
const l1 = sound("tom ~!49").speed("1.5 ~!49").gain("0.199 ~!49").gate(15).release(0.14).hpf(150).lpf(900).room(0.14);
export default song({ title: "password-put-d", bpm: 480, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
