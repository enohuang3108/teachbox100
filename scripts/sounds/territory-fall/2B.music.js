import { note, saw, song } from "walzerjs";
// 64 格，每格 0.05 秒。第一下在 1.0 秒土地出現，2.05 秒換鏡頭時高八度加進來，最後 0.3 秒滾奏
const beat = "~!20 x ~!5 x ~!4 x ~!4 x ~!4 x ~!3 x ~!2 x ~!2 x ~!2 x ~ x ~ x!6";
const near = (t) => t.struct(beat).sound("marimba").begin(0.015).attack(0.002).nudge(0.02).lpf(saw.exp(500, 5000)).room(saw.range(0.5, 0.05)).release(saw.range(0.5, 0.1));
const wood = near(note("[d3,d4]")).gain(saw.exp(0.022, 0.75));
const high = near(note("[d4,d5]")).gain(saw.exp(0.004, 0.75)).during("0.64-1");
// 最後 0.3 秒再疊一層更高的，讓最大聲落在砸到那一刻
const top = near(note("[a4,d5,a5]")).gain(saw.map((v) => Math.max(0, (v - 0.88) / 0.12) ** 1.5 * 0.7)).during("0.9-1");
const rumble = note("d3@44").sound("timpaniRoll").attack(2.2).gain(0.5).release(0.08).room(0.1).during("0.3-1");
const glint = note("~ [d6,a6] ~!30").sound("kalimba_tanzania").nudge(0.016).gain(0.12).release(0.6).room(0.6);
export default song({ title: "fall drumming", bpm: 75, bars: 1, loop: false, tail: 0.5, each: (t) => t.roomsize(2.5) }, { wood, high, top, rumble, glint });
