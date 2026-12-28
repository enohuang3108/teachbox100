import { song, sound } from "walzerjs";
// 跟原本的砲一樣沉，轟一下就收
const l0 = sound("tom ~!64 ~!55").speed("1 ~!64 ~!55").gain("0.354 ~!64 ~!55").gate(60).release(0.14).hpf(150).lpf(900).room(0.14);
const l1 = sound("bassDrum ~!64 ~!55").speed("1.6 ~!64 ~!55").gain("0.315 ~!64 ~!55").gate(60).release(0.25).hpf(80).lpf(800).room(0.18);
const l2 = sound("brown ~!64 ~!55").speed("1 ~!64 ~!55").gain("1.596 ~!64 ~!55").postgain(1.247).gate(70).release(0.2).attack(0.004).decay(0.6).sustain(0).hpf(90).lpf(900).room(0.18);
export default song({ title: "password-boom-a", bpm: 200, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.9) }, { l0, l1, l2 });
