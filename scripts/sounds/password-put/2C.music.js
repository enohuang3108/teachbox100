import { note, song, sound } from "walzerjs";
// 石頭喀，底下一個木琴低音
const l0 = sound("rimclick ~!59").speed("0.62 ~!59").gain("0.706 ~!59").gate(10).release(0.05).lpf(2600).room(0.12);
const l1 = sound("cajon:2 ~!59").speed("1.271 ~!59").gain("0.223 ~!59").gate(10).release(0.05).hpf(180).lpf(1300).room(0.1);
const l2 = note("d4 ~!59").sound("marimba").gain("0.397 ~!59").gate(20).release(0.14).begin(0.012).attack(0.002).room(0.12);
export default song({ title: "password-put-c", bpm: 400, bars: 1, loop: false, tail: 0, each: (t) => t.roomsize(0.6) }, { l0, l1, l2 });
