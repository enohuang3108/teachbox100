import { questionFrom, questionRow } from "@/lib/questions/share";
import { DIFFICULTIES, type Difficulty, type Question } from "@/lib/questions/types";
import { clean, defineCodec, fail, RS, US } from "@/lib/share/codec";
import { MAX_STAGES } from "./game";
import type { Mode } from "./store";

/** bank 為 null 代表用內建題庫，連結不用塞整份題目 */
export interface RailSetup {
  /** 沒寫就是單人 */
  mode?: Mode;
  level: "easy" | "hard";
  stages: number;
  bank: Question[] | null;
  cap: Difficulty;
  /** 題庫名稱；收到的人在清單裡看得到選了哪份 */
  title?: string;
  /** 依照題庫順序出題 */
  ordered?: boolean;
}

// 版本 1 沒有關數與單人／多人，那時一局只有一關
const VERSION = "2";

export const railShare = defineCodec<RailSetup>(
  (s) =>
    [
      [VERSION, s.level, s.cap[0], s.bank ? "c" : "d", s.ordered ? "1" : "0", s.bank && s.title ? clean(s.title) : "", s.stages, s.mode === "team" ? "t" : "s"].join(US),
      ...(s.bank ?? []).map(questionRow),
    ].join(RS),
  (text) => {
    const [head, ...rows] = text.split(RS);
    const [version, level, capKey, source, ordered, title, count, mode, ...rest] = head.split(US);
    if (title === undefined || rest.length) fail();
    if (version === "1" ? count !== undefined : version !== VERSION || (mode !== "s" && mode !== "t")) fail();
    const stages = version === "1" ? 1 : Number(count);
    if (!Number.isInteger(stages) || stages < 1 || stages > MAX_STAGES) fail();
    if (level !== "easy" && level !== "hard") return fail();
    if ((source !== "c" && source !== "d") || (ordered !== "0" && ordered !== "1")) fail();
    if (source === "d" && rows.length) fail();
    return {
      ...(mode === "t" ? { mode: "team" as const } : {}),
      level,
      stages,
      cap: DIFFICULTIES.find((d) => d[0] === capKey) ?? fail(),
      bank: source === "d" ? null : rows.map(questionFrom),
      ...(title ? { title } : {}),
      ...(ordered === "1" ? { ordered: true } : {}),
    };
  },
);
