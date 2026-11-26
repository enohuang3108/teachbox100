import { questionFrom, questionRow } from "@/lib/questions/share";
import type { Difficulty, Question } from "@/lib/questions/types";
import { DIFFICULTIES } from "@/lib/questions/types";
import { clean, defineCodec, fail, RS, US } from "@/lib/share/codec";
import { HEART_OPTIONS, MONSTER_OPTIONS, type Mode } from "./game";

/** bank 為 null 代表使用內建題庫，分享連結不重複攜帶內建內容 */
export interface QuestSetup {
  bank: Question[] | null;
  cap: Difficulty;
  mode: Mode;
  monsters: number;
  hearts: number;
  names: [string, string];
  /** 題庫名稱；收到的人在清單裡看得到選了哪份 */
  title?: string;
}

const VERSION = "1";

export const questShare = defineCodec<QuestSetup>(
  (setup) =>
    [
      [
        VERSION,
        setup.cap[0],
        setup.mode === "coop" ? "c" : "v",
        setup.monsters,
        setup.hearts,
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
    if ((fields.length !== 8 && fields.length !== 9) || fields[0] !== VERSION) fail();
    const cap = DIFFICULTIES.find((difficulty) => difficulty[0] === fields[1]) ?? fail();
    const mode: Mode = fields[2] === "c" ? "coop" : fields[2] === "v" ? "versus" : fail();
    const monsters = Number(fields[3]);
    const hearts = Number(fields[4]);
    if (!(MONSTER_OPTIONS as readonly number[]).includes(monsters)) fail();
    if (!(HEART_OPTIONS as readonly number[]).includes(hearts)) fail();
    const names = [fields[5], fields[6]] as [string, string];
    if (names.some((name) => !name.trim() || name.length > 12)) fail();
    const source = fields[7];
    if (source !== "c" && source !== "d") fail();
    if (source === "d" && rows.length > 0) fail();
    if (rows.some((row) => row.split(US).length !== 6)) fail();
    return {
      ...(fields[8] ? { title: fields[8] } : {}),
      cap,
      mode,
      monsters,
      hearts,
      names,
      bank: source === "d" ? null : rows.map(questionFrom),
    };
  },
);
