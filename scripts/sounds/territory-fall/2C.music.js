import { note, saw, song, sound } from "walzerjs";
// 64 格，每格 0.05 秒。1.0 秒土地出現後，琴音從很高一路往下掉，越來越密、越大聲；底下是慢放的風聲
const drop = "~!20 g6 ~!4 e6 ~!3 d6 ~!3 b5 ~!2 a5 ~!2 g5 ~!2 e5 ~ d5 ~ b4 ~ a4 ~ g4 ~ e4 ~ d4 b3 a3 g3 e3 d3";
const wood = note(drop).sound("marimba").nudge(0.02).gain(saw.exp(0.03, 0.8)).lpf(saw.exp(900, 6000)).room(saw.range(0.5, 0.05)).release(0.16);
const string = note(drop).sound("harp").nudge(0.02).gain(saw.exp(0.03, 0.62)).lpf(saw.exp(900, 6000)).room(saw.range(0.5, 0.05)).release(0.2);
const wind = sound("~!24 swoosh@40").speed(0.48).gain(0.8).hpf(260).lpf(5000).release(0.12).room(0.12);
const rumble = note("~!20 d3@44").sound("timpaniRoll").attack(2.2).gain(0.4).release(0.1).room(0.1);
const glint = note("~ ~ [d6,a6] ~!61").sound("kalimba_tanzania").nudge(0.016).gain(0.12).release(0.6).room(0.6);
export default song({ title: "fall wind", bpm: 75, bars: 1, loop: false, tail: 0.5, each: (t) => t.roomsize(2.5) }, { wood, string, wind, rumble, glint });
