import { note, sound, song } from "walzerjs";
// 先是手指按下去的木頭聲，馬上一點點亮亮的鈴，表示收到了
const press = sound("cajon:3").speed(1.5).gain(0.2).hpf(250).room(0.08);
const tick = sound("woodblock:1").speed(0.8).gain(0.14).lpf(4000).room(0.08);
const bell = note("[~ d6 ~ ~ ~ ~] ~").sound("glockenspiel").gate(4).gain(0.9).lpf(7000).release(0.25).room(0.14);
export default song({ title: "ready button", bpm: 480, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { press, tick, bell });
