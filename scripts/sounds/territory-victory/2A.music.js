import { note, rand, saw, song, sound } from "walzerjs";
// 30 格，每格 0.1 秒。0 秒旗子插下，0.3 秒布條全開（全曲最重），後面拇指琴是紙屑
const drum = sound("bassDrum ~!29").gain(0.25).room(0.2);
const thud = note("[g3,d4] ~!29").sound("marimba").begin(0.015).attack(0.002).gain(0.45).release(0.3).room(0.2);
const sweep = note("[g3 a3 b3 d4] [e4 g4 a4 b4] [d5 e5 g5 a5] ~!27").sound("harp").gain("[0.25 0.27 0.29 0.3] [0.32 0.34 0.36 0.38] [0.4 0.42 0.43 0.45] ~!27").release(0.6).room(0.2);
const bell = note("~!3 [g4,d5]@20 ~!7").sound("tubularBells").gain(0.4).release(1).room(0.25);
const piano = note("~!3 [g3,d4,g4,b4]@6 [g3,b3,d4,g4,d5]@15 ~!6").sound("grand").gain("~!3 0.42@6 0.34@15 ~!6").release(0.8).room(0.2);
const tune = note("~!3 g5 ~!2 b5 ~!2 d6 ~!20").sound("marimba").gain("~!3 0.5 ~!2 0.42 ~!2 0.46 ~!20").release(0.4).room(0.2);
const paper = note("[d6 e6 g6 b5 e6 a5 g6 d6]*4").sound("kalimba_tanzania").prob(0.55).during("0.36-0.72").gain(saw.range(0.26, 0.04)).pan(rand.range(0.3, 0.7)).release(0.3).room(0.3);
export default song({ title: "victory bells", bpm: 80, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(2).roomlp(4500) }, { drum, thud, sweep, bell, piano, tune, paper });
