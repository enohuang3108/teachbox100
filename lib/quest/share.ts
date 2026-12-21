import { questionFrom, questionRow } from "@/lib/questions/share";
import type { Difficulty, Question } from "@/lib/questions/types";
import { DIFFICULTIES } from "@/lib/questions/types";
import { clean, defineCodec, fail, RS, US } from "@/lib/share/codec";
import { HEART_OPTIONS, MONSTER_OPTIONS } from "./game";

/** bank 為 null 代表使用內建題庫，分享連結不重複攜帶內建內容 */
export interface QuestSetup {
  bank: Question[] | null;
  cap: Difficulty;
  monsters: number;
  hearts: number;
  /** 題庫名稱；收到的人在清單裡看得到選了哪份 */
  title?: string;
}

/** 2：單人闖關。1 是兩隊的版本（多了模式與隊名），舊連結照樣收 */
const VERSION = "2";

/** 舊連結的關卡數、心數換成現在選項裡最接近的 */
const nearest = (options: readonly number[], value: number) =>
  options.reduce((best, option) => (Math.abs(option - value) < Math.abs(best - value) ? option : best));

export const questShare = defineCodec<QuestSetup>(
  (setup) =>
    [
      [
        VERSION,
        setup.cap[0],
        setup.monsters,
        setup.hearts,
        setup.bank ? "c" : "d",
        ...(setup.bank && setup.title ? [clean(setup.title)] : []),
      ].join(US),
      ...(setup.bank ?? []).map(questionRow),
    ].join(RS),
  (text) => {
    const [head, ...rows] = text.split(RS);
    let fields = head.split(US);
    if (fields[0] === "1") {
      // 1：版本、難度、模式、怪物、心、紅隊名、藍隊名、來源、題庫名
      if (fields.length !== 8 && fields.length !== 9) fail();
      if (fields[2] !== "c" && fields[2] !== "v") fail();
      const monsters = Number(fields[3]), hearts = Number(fields[4]);
      if (![3, 5, 8].includes(monsters) || !(hearts >= 1 && hearts <= 5)) fail();
      fields = [VERSION, fields[1], String(nearest(MONSTER_OPTIONS, monsters)), String(nearest(HEART_OPTIONS, hearts)), ...fields.slice(7)];
    }
    if ((fields.length !== 5 && fields.length !== 6) || fields[0] !== VERSION) fail();
    const cap = DIFFICULTIES.find((difficulty) => difficulty[0] === fields[1]) ?? fail();
    const monsters = fields[2] === "5" ? 6 : Number(fields[2]); // 舊單人版長路線
    const hearts = Number(fields[3]);
    if (!(MONSTER_OPTIONS as readonly number[]).includes(monsters)) fail();
    if (!(HEART_OPTIONS as readonly number[]).includes(hearts)) fail();
    const source = fields[4];
    if (source !== "c" && source !== "d") fail();
    if (source === "d" && rows.length > 0) fail();
    if (rows.some((row) => row.split(US).length !== 6)) fail();
    return {
      ...(fields[5] ? { title: fields[5] } : {}),
      cap,
      monsters,
      hearts,
      bank: source === "d" ? null : rows.map(questionFrom),
    };
  },
);
