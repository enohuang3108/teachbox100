import { questionFrom, questionRow } from "@/lib/questions/share";
import type { Difficulty, Question } from "@/lib/questions/types";
import { DIFFICULTIES } from "@/lib/questions/types";
import { clean, defineCodec, fail, RS, US } from "@/lib/share/codec";
import { DURABILITY_OPTIONS } from "./game";

/** bank 為 null 代表使用內建題庫，分享連結不重複攜帶內建內容 */
export interface CannonSetup {
  bank: Question[] | null;
  cap: Difficulty;
  durability: number;
  names: [string, string];
  /** 題庫名稱；收到的人在清單裡看得到選了哪份 */
  title?: string;
}

const VERSION = "1";

export const cannonShare = defineCodec<CannonSetup>(
  (setup) =>
    [
      [
        VERSION,
        setup.cap[0],
        setup.durability,
        clean(setup.names[0]),
        clean(setup.names[1]),
        setup.bank ? "c" : "d",
        ...(setup.bank && setup.title ? [clean(setup.title)] : []),
      ].join(US),
      ...(setup.bank ?? []).map(questionRow),
    ].join(RS),
  (text) => {
    const [head, ...rows] = text.split(RS);
    const fields = head.split(US);
    if ((fields.length !== 6 && fields.length !== 7) || fields[0] !== VERSION) fail();
    const cap = DIFFICULTIES.find((difficulty) => difficulty[0] === fields[1]) ?? fail();
    const durability = Number(fields[2]);
    if (!DURABILITY_OPTIONS.includes(durability)) fail();
    const names = [fields[3], fields[4]] as [string, string];
    if (names.some((name) => !name.trim() || name.length > 12)) fail();
    const source = fields[5];
    if (source !== "c" && source !== "d") fail();
    if (source === "d" && rows.length > 0) fail();
    if (rows.some((row) => row.split(US).length !== 6)) fail();
    return {
      ...(fields[6] ? { title: fields[6] } : {}),
      cap,
      durability,
      names,
      bank: source === "d" ? null : rows.map(questionFrom),
    };
  },
);
