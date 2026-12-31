import { pages } from "@/app/pages.config";
import { cannonShare } from "@/lib/cannon/share";
import { clockShare } from "@/lib/clock/share";
import { diceShare } from "@/lib/dice/share";
import { gachaShare } from "@/lib/gacha/share";
import { ichibanShare } from "@/lib/ichiban/share";
import { ladderShare } from "@/lib/ladder/share";
import { multiplicationShare } from "@/lib/math/share";
import { memoryShare } from "@/lib/memory/share";
import { ultimatePasswordShare } from "@/lib/ultimate-password/share";
import { monopolyShare } from "@/lib/monopoly/share";
import { morrisShare } from "@/lib/morris/share";
import { questShare } from "@/lib/quest/share";
import { railShare } from "@/lib/rail-rush/share";
import { scoreboardShare } from "@/lib/scoreboard/share";
import { territoryShare } from "@/lib/territory/share";
import { timerShare } from "@/lib/timer/share";
import { wheelShare } from "@/lib/wheel/share";
import type { Question } from "@/lib/questions/types";
import type { ShareCodec } from "./codec";

/**
 * 有分享連結的單元。key 同 `pages.config`：分享時存的是 key，打開時導回 `pages[key].path`。
 * key 一旦有連結在外面就不能改名。
 */
export const SHARE_CODECS = {
  monopoly: monopolyShare,
  wheel: wheelShare,
  gacha: gachaShare,
  ichiban: ichibanShare,
  memory: memoryShare,
  multiplication: multiplicationShare,
  scoreboard: scoreboardShare,
  "quiz-territory": territoryShare,
  "quiz-morris": morrisShare,
  "quiz-quest": questShare,
  "quiz-cannon": cannonShare,
  "rail-rush": railShare,
  "ultimate-password": ultimatePasswordShare,
  dice: diceShare,
  ladder: ladderShare,
  timer: timerShare,
  "clock-current-time": clockShare,
};

export type ShareUnit = keyof typeof SHARE_CODECS;
export type SetupOf<K extends ShareUnit> =
  (typeof SHARE_CODECS)[K] extends ShareCodec<infer T> ? T : never;

/** 出題的單元，題目放在設定的哪一欄 */
type Quizzed = { bank: Question[] | null; title?: string } | { questions: Question[] | null; title?: string };

/** 設定卡交出來的一份：分享、存成課程都用它。出題的單元要說選了哪份題庫（示範題庫是 null） */
export type ShareConfig = {
  [K in ShareUnit]: { unit: K; setup: SetupOf<K> } & (SetupOf<K> extends Quizzed ? { bankId: string | null } : { bankId?: undefined });
}[ShareUnit];

/** 用題庫出題的單元 */
const QUIZZED = new Set<ShareUnit>(["monopoly", "quiz-territory", "quiz-morris", "quiz-quest", "quiz-cannon", "rail-rush", "ultimate-password"]);
export const usesBank = (unit: ShareUnit) => QUIZZED.has(unit);

/** 設定裡的題目與題庫名稱；不出題的單元是 null */
export function questionsIn(setup: object): { questions: Question[] | null; title?: string } | null {
  const { bank, questions = bank, title } = setup as { bank?: Question[] | null; questions?: Question[] | null; title?: string };
  return questions === undefined ? null : { questions, title };
}

/** 換掉設定裡的題目；不出題的單元原樣回傳 */
export function withQuestions<T extends object>(setup: T, questions: Question[] | null, title?: string): T {
  if (!questionsIn(setup)) return setup;
  const { title: _, ...rest } = setup as T & { title?: string };
  return { ...rest, ["bank" in setup ? "bank" : "questions"]: questions, ...(title && { title }) } as unknown as T;
}

export const isShareUnit = (unit: unknown): unit is ShareUnit =>
  typeof unit === "string" && Object.hasOwn(SHARE_CODECS, unit);

export const sharePath = (unit: ShareUnit) => pages[unit].path;

/** 各單元的 codec 型別不同，呼叫端只知道 unit 字串時走這兩個 */
export const encodeFor = <K extends ShareUnit>(unit: K, setup: SetupOf<K>) =>
  (SHARE_CODECS[unit] as unknown as ShareCodec<SetupOf<K>>).encode(setup);
export const prepareFor = <K extends ShareUnit>(unit: K, setup: SetupOf<K>) =>
  (SHARE_CODECS[unit] as unknown as ShareCodec<SetupOf<K>>).prepare(setup);
export const decodeFor = <K extends ShareUnit>(unit: K, hash: string) =>
  (SHARE_CODECS[unit] as unknown as ShareCodec<SetupOf<K>>).decode(hash);
