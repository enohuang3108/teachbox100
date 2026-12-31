import { clean, defineCodec, fail, num, RS, rows, US } from "@/lib/share/codec";
import { STEPS, type Mode } from "./store";

/** 分數不分享：拿到連結的班級從 0 分開始 */
export interface ScoreboardSetup {
  mode: Mode;
  names: string[];
  step: number;
}

// 第三、四欄以前是卡片配色。計分板只剩一種樣子，欄位留著填固定值，新舊連結兩邊都打得開；
// 第五欄是模式，沒有這欄的舊連結就是多組
export const scoreboardShare = defineCodec<ScoreboardSetup>(
  (s) => [["1", s.step, "paper", 0, s.mode].join(US), ...s.names.map(clean)].join(RS),
  (text) => {
    const [[, step, , , mode], ...names] = rows(text, "1");
    if (!(STEPS as readonly number[]).includes(num(step))) fail();
    if (mode === "duel" && names.length !== 2) fail();
    return { mode: mode === "duel" ? "duel" : "groups", names: names.map(([name = ""]) => name), step: num(step) };
  },
);
