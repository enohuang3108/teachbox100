import { song, sound } from "walzerjs";
// 咚一聲，馬上收乾淨
const l0 = sound("tom ~!49").speed("1.1 ~!49").gain("0.354 ~!49").gate(20).release(0.14).hpf(150).lpf(900).room(0.14);
const l1 = sound("cajon:2 ~!49").speed("0.7 ~!49").gain("0.561 ~!49").gate(14).release(0.05).hpf(110).lpf(1500).room(0.12);
export default song({ title: "quest-smash-b", bpm: 480, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
