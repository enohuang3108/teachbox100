import { note, song, sound } from "walzerjs";
// 咚一聲，木琴低和弦一起敲下去
const l0 = sound("tom ~!64 ~!64 ~!1").speed("1.2 ~!64 ~!64 ~!1").gain("0.354 ~!64 ~!64 ~!1").gate(35).release(0.14).hpf(150).lpf(1100).room(0.14);
const l1 = note("[g3,d4,a4] ~!64 ~!64 ~!1").sound("marimba").gain("0.397 ~!64 ~!64 ~!1").gate(45).release(0.3).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "password-boom-b", bpm: 184.615, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.9) }, { l0, l1 });
