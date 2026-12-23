import { sound, song } from "walzerjs";
// 像敲兩下門說「好了」，真的木塊，沒有固定音高
const knock = sound("[woodblock:2 ~ ~ woodblock:2 ~ ~ ~ ~]").speed("[0.62 ~ ~ 0.78 ~ ~ ~ ~]").gain("[0.42 ~ ~ 0.5 ~ ~ ~ ~]").lpf(4500).room(0.1);
const box = sound("[cajon:2 ~ ~ cajon:2 ~ ~ ~ ~]").speed("[1.2 ~ ~ 1.5 ~ ~ ~ ~]").gain("[0.32 ~ ~ 0.34 ~ ~ ~ ~]").hpf(180).room(0.1);
export default song({ title: "ready knock", bpm: 480, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.8) }, { knock, box });
