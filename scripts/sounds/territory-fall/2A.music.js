import { note, song, sound } from "walzerjs";
// 32 格，每格 0.1 秒，3.2 秒砸到。0.116 秒閃光、1.0 秒土地出現、2.05 秒鏡頭切到後面
const gong = sound("gong@32").speed(-1.5).begin(0.467).attack(3).gain(0.85).hpf(150).lpf(4000).room(0.15);
const cymbal = sound("cymbalSwell@32").begin(0.23).end(0.68).speed(1.5).attack(3.2).gain(0.42).lpf(900).lpenv(2.5).lpattack(3.1).gate(1.02).release(0.1).room(0.15);
const rumble = note("~!10 d3@22").sound("timpaniRoll").attack(2.2).gain(0.55).release(0.1).room(0.15);
const glint = note("~ [d6,a6] ~!30").sound("kalimba_tanzania").nudge(0.016).gain(0.12).release(0.6).room(0.6);
const turn = note("~!20 [~ d3] ~!11").sound("timpani").gain(0.15).room(0.15);
const rush = sound("~!22 [~ swoosh@9]@10").gain(0.3).lpf(3000).room(0.15);
export default song({ title: "fall gong", bpm: 75, bars: 1, loop: false, tail: 0.5, each: (t) => t.roomsize(2.5) }, { gong, cymbal, rumble, glint, turn, rush });
