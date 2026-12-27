import { chord, note, song, sound } from "walzerjs";
// G 大調五聲，跟共用音效同一個調。16 小節 32 秒：前 8 小節木琴唱，後 8 小節換鐵琴回答、木琴休息
const changes = "<G Em C D G Em C D G Em C D Em C D G>";
// 低音木琴：每小節 3+3+2 的腳步，往前走的感覺
const walk = chord(changes).rootNotes(4).struct("x ~ ~ x ~ ~ x ~").sound("marimba").begin(0.015).attack(0.002).gate(0.9).release(0.12).lpf(2200).gain(0.24).room(0.1);
// 鐵琴在反拍輕輕墊和弦
const pad = chord(changes).voicing("close").anchor("d5").struct("~ x ~ x").sound("vibraphone").gate(0.8).release(0.3).lpf(3500).gain(0.09).room(0.2);
// 主旋律：木琴，音少、句尾留白
const tune = note("<[b4 ~ d5 ~ e5 d5 b4 ~] [g4 ~ b4 ~ a4 ~ ~ ~] [e4 g4 ~ e5 ~ d5 ~ ~] [a4 ~ b4 ~ d5 ~ ~ ~] [b4 ~ d5 ~ e5 g5 e5 ~] [d5 ~ b4 ~ g4 ~ ~ ~] [e4 g4 ~ a4 ~ b4 ~ ~] [a4 ~ g4 ~ ~ ~ ~ ~]>").sound("marimba").gate(1).release(0.2).gain(0.26).room(0.14).during("0-8");
// 後半：鐵琴慢慢回答，木琴讓出位置
const answer = note("<[d5 ~ ~ b4 ~ ~ g4 ~] [e4 ~ ~ ~ g4 ~ ~ ~] [e5 ~ ~ d5 ~ ~ b4 ~] [a4 ~ ~ ~ ~ ~ ~ ~] [g4 ~ ~ b4 ~ ~ e5 ~] [d5 ~ ~ ~ e5 ~ ~ ~] [d5 ~ ~ b4 ~ ~ a4 ~] [g4 ~ ~ ~ ~ ~ d5 ~]>").sound("vibraphone").gate(1.5).release(0.5).lpf(4500).gain(0.2).room(0.22).during("8-16");
// 後半木琴只點兩個音，接回開頭
const dots = note("<~ [~ ~ ~ ~ d5 ~ b4 ~] ~ [~ ~ ~ ~ d5 ~ e5 ~] ~ [~ ~ ~ ~ g4 ~ a4 ~] ~ [~ ~ ~ ~ a4 ~ ~ ~]>").sound("marimba").gate(1).release(0.15).gain(0.18).room(0.14).during("8-16");
const shake = sound("shaker*8").gain("0.07 0.03 0.05 0.03 0.07 0.03 0.05 0.04").lpf(7000);
const click = sound("~ rimclick ~ rimclick").gain(0.07).lpf(3500).room(0.1);
export default song({ title: "board walk", bpm: 120, bars: 16, each: (t) => t.roomsize(1.2).roomlp(5000) }, { walk, pad, tune, answer, dots, shake, click });
