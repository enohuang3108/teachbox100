import { note, song, sound } from "walzerjs";
const thumb = note("b3").sound("kalimba_tanzania").gain(0.4).gate(0.35).release(0.06).lpf(2000).room(0.06);
const felt = sound("kickSoft").gain(0.1).hpf(150).room(0.06);
export default song({ title: "tile soft", bpm: 720, bars: 1, loop: false, tail: 0.05, each: (t) => t.roomsize(0.8) }, { thumb, felt });
