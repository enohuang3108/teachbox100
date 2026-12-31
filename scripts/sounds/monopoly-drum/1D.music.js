import { note, sound, song } from "walzerjs";
const boom = sound("bassDrum ~!15").gate(8).release(0.12).hpf(200).lpf(1400).gain(0.3).room(0.15);
const body = note("d4 ~!15").sound("marimba").begin(0.015).attack(0.002).gate(5).release(0.1).lpf(2500).gain(0.4).room(0.1);
const tick = note("d5 ~!15").sound("marimba").gate(3).release(0.08).gain(0.24).room(0.1);
export default song({ title: "drum boom", bpm: 480, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1) }, { boom, body, tick });
