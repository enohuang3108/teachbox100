import { note, song } from "walzerjs";
// 25 格，每格 0.04 秒。0 秒按下，0.40 秒金額彈出，硬幣落在 0.40、0.48、0.60 秒
const press = note("g4 ~!24").sound("marimba").begin(0.015).attack(0.002).gain(0.3).gate(0.9).release(0.12).room(0.1);
const coins = note("~!10 d6 ~ e6 ~!2 d6 ~!9").sound("kalimba_tanzania").gain("~!10 0.45 ~ 0.3 ~!2 0.2 ~!9").release(0.35).room(0.12);
const body = note("~!10 d5 ~!14").sound("marimba").gain(0.24).release(0.2).room(0.12);
export default song({ title: "money coins", bpm: 240, bars: 1, loop: false, tail: 0.2, each: (t) => t.roomsize(0.8) }, { press, coins, body });
