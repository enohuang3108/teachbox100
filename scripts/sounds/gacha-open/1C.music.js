import { note, sound, song } from "walzerjs";
// 「啵」：短短的音往上彈，加一點殼分開的木頭聲（合成音加錄音）
const pop = note("a4 ~!39").sound("sine").partials([1, 0.12, 0.05]).penv(-9).pdecay(0.05).adsr(0.003, 0.13, 0, 0.03).gain(1.1).room(0.08);
const shell = sound("woodblock:1 ~!39").speed(1.3).gate(2).release(0.04).hpf(250).lpf(3000).gain(0.5).room(0.1);
const end = note("~!16 d5 ~!2 [b4,g5]@12 ~!8").sound("marimba").gate("~!16 2 ~!2 1 ~!8").release(0.3).gain("~!16 0.32 ~!2 0.44 ~!8").room(0.14);
const glow = note("~!19 [g4,d5]@12 ~!9").sound("vibraphone").gate(1).release(0.5).lpf(4000).gain(0.1).room(0.2);
export default song({ title: "gacha open simple", bpm: 120, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(1) }, { pop, shell, end, glow });
