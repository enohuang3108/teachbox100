import { sound, song } from "walzerjs";
// 上一輪 A 的木琴低音幾乎是純音才像電子音；這裡用真的木箱和木塊，沒有固定音高
const box = sound("cajon:2").speed(1.1).gain(0.6).hpf(130).room(0.05);
const block = sound("woodblock:2").speed(0.55).gain(0.26).lpf(3000).room(0.05);
export default song({ title: "tile box", bpm: 720, bars: 1, loop: false, tail: 0.05, each: (t) => t.roomsize(0.6) }, { box, block });
