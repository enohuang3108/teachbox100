import { note, song, sound } from "walzerjs";
// 高一點、更短，像圍棋子敲在木盤上
const stone = note("[d5,a5]").sound("marimba").gain(0.4).gate(0.18).release(0.04).room(0.06);
const board = note("g3").sound("marimba").begin(0.015).attack(0.002).gain(0.24).gate(0.2).release(0.05).room(0.06);
const click = sound("rim").gain(0.05).lpf(5000).room(0.06);
export default song({ title: "tile stone", bpm: 720, bars: 1, loop: false, tail: 0.05, each: (t) => t.roomsize(0.8) }, { stone, board, click });
