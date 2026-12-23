import { sound, song } from "walzerjs";
// 手鼓的皮和木箱邊緣，像厚木牌平平蓋在桌上
const flat = sound("bongo").speed(0.8).gain(0.5).begin(0.01).hpf(110).lpf(2600).room(0.05);
const edge = sound("cajon:3").speed(1.3).gain(0.4).hpf(200).lpf(5000).room(0.05);
export default song({ title: "tile plate", bpm: 720, bars: 1, loop: false, tail: 0.05, each: (t) => t.roomsize(0.6) }, { flat, edge });
