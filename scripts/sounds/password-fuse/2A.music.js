import { song, sound } from "walzerjs";
// 石頭喀一下
const l0 = sound("rimclick ~!29").speed("0.95 ~!29").gain("0.792 ~!29").gate(6).release(0.05).lpf(2600).room(0.12);
const l1 = sound("cajon:2 ~!29").speed("1.947 ~!29").gain("0.251 ~!29").gate(6).release(0.05).hpf(180).lpf(1300).room(0.1);
export default song({ title: "password-fuse-a", bpm: 800, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1 });
