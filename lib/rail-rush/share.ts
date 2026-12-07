import { questionFrom, questionRow } from "@/lib/questions/share";
import { DIFFICULTIES, type Difficulty, type Question } from "@/lib/questions/types";
import { clean, defineCodec, fail, RS, US } from "@/lib/share/codec";
import type { Level } from "./game";

/** bank 為 null 代表用內建題庫，連結不用塞整份題目 */
export interface RailSetup {
  level: Level;
  bank: Question[] | null;
  cap: Difficulty;
  /** 題庫名稱；收到的人在清單裡看得到選了哪份 */
  title?: string;
  /** 依照題庫順序出題 */
  ordered?: boolean;
}

const VERSION = "1";

export const railShare = defineCodec<RailSetup>(
  (s) =>
    [
      [VERSION, s.level, s.cap[0], s.bank ? "c" : "d", s.ordered ? "1" : "0", s.bank && s.title ? clean(s.title) : ""].join(US),
      ...(s.bank ?? []).map(questionRow),
    ].join(RS),
  (text) => {
    const [head, ...rows] = text.split(RS);
    const [version, level, capKey, source, ordered, title, ...rest] = head.split(US);
    if (version !== VERSION || title === undefined || rest.length) fail();
    if (level !== "easy" && level !== "hard") return fail();
    if ((source !== "c" && source !== "d") || (ordered !== "0" && ordered !== "1")) fail();
    if (source === "d" && rows.length) fail();
    return {
      level,
      cap: DIFFICULTIES.find((d) => d[0] === capKey) ?? fail(),
      bank: source === "d" ? null : rows.map(questionFrom),
      ...(title ? { title } : {}),
      ...(ordered === "1" ? { ordered: true } : {}),
    };
  },
);
