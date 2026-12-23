import { note, sound, song } from "walzerjs";
// 非洲木琴的木條有沙沙的雜音，跟整套同調但不像純音
const bar = note("[g3,d4]").sound("balafon").gain(1.6).gate(0.5).release(0.07).room(0.05);
const tap = sound("cajon:3").speed(1.7).gain(0.07).hpf(300).lpf(5000).room(0.05);
export default song({ title: "tile balafon", bpm: 720, bars: 1, loop: false, tail: 0.05, each: (t) => t.roomsize(0.6) }, { bar, tap });
