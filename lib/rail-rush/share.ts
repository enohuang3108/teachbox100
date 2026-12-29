import { questionFrom, questionRow } from "@/lib/questions/share";
import { DIFFICULTIES, type Difficulty, type Question } from "@/lib/questions/types";
import { clean, defineCodec, fail, RS, US } from "@/lib/share/codec";
import { SPEEDS, STAGE_OPTIONS, nearestStages, type Mode, type Speed } from "./game";

/** bank 為 null 代表用示範題庫，連結不用塞整份題目 */
export interface RailSetup {
  /** 沒寫就是單人 */
  mode?: Mode;
  speed: Speed;
  stages: number;
  bank: Question[] | null;
  cap: Difficulty;
  /** 題庫名稱；收到的人在清單裡看得到選了哪份 */
  title?: string;
  /** 依照題庫順序出題 */
  ordered?: boolean;
}

// 版本 1 沒有關數與單人／多人，那時一局只有一關。版本 1、2 的難度是 easy、hard，hard 的車速等於現在的普通
const VERSION = "3";

export const railShare = defineCodec<RailSetup>(
  (s) =>
    [
      [VERSION, s.speed, s.cap[0], s.bank ? "c" : "d", s.ordered ? "1" : "0", s.bank && s.title ? clean(s.title) : "", s.stages, s.mode === "team" ? "t" : "s"].join(US),
      ...(s.bank ?? []).map(questionRow),
    ].join(RS),
  (text) => {
    const [head, ...rows] = text.split(RS);
    const [version, pace, capKey, source, ordered, title, count, mode, ...rest] = head.split(US);
    if (title === undefined || rest.length) fail();
    if (version === "1" ? count !== undefined : (version !== "2" && version !== VERSION) || (mode !== "s" && mode !== "t")) fail();
    const asked = version === "1" ? 1 : Number(count);
    if (!Number.isInteger(asked) || asked < 1 || asked > STAGE_OPTIONS.at(-1)!) fail();
    const stages = version === VERSION ? (STAGE_OPTIONS.includes(asked) ? asked : fail()) : nearestStages(asked);
    if (version !== VERSION && pace !== "easy" && pace !== "hard") fail();
    const speed = version !== VERSION && pace === "hard" ? "normal" : (SPEEDS.find((one) => one === pace) ?? fail());
    if ((source !== "c" && source !== "d") || (ordered !== "0" && ordered !== "1")) fail();
    if (source === "d" && rows.length) fail();
    return {
      ...(mode === "t" ? { mode: "team" as const } : {}),
      speed,
      stages,
      cap: DIFFICULTIES.find((d) => d[0] === capKey) ?? fail(),
      bank: source === "d" ? null : rows.map(questionFrom),
      ...(title ? { title } : {}),
      ...(ordered === "1" ? { ordered: true } : {}),
    };
  },
);
