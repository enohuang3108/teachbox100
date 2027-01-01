import { drawFromDeck, type QuestionDeck } from "@/lib/questions/deck";
import { difficultyOf, withinCap, type Difficulty, type Question } from "@/lib/questions/types";

/**
 * 打怪闖關（單人）：沿著浮島的小路打幾隻小怪，最後打山頂的石像 Boss。
 * 每一題先選招式（＝題目難度），答對照招式扣血，答錯被反擊扣一顆心。
 */

export const MONSTER_OPTIONS = [3, 6] as const;
export const HEART_OPTIONS = [3, 5] as const;
/** 小怪的血 */
export const MONSTER_HP = 2;
/** Boss 第一階段：護盾水晶幾顆 */
export const SHIELD = 3;
/** Boss 第二階段：胸口核心幾滴血 */
export const CORE = 3;

// 同難度共用題堆，切換招式也不會提前重複出題。沿用原來的存檔鍵。
type Tier = "light" | "heavy";
export const WEAPONS = ["light", "ice", "heavy", "thunder"] as const;
export type Weapon = (typeof WEAPONS)[number];
export const TIER: Record<Weapon, Tier> = { light: "light", ice: "light", heavy: "heavy", thunder: "heavy" };
export const RULES = {
  light: { damage: 1, cooldown: 1 },
  heavy: { damage: 2, cooldown: 2 },
} as const;

export const BOOLEAN_OPTIONS = ["是", "否"];
export const optionsOf = (question: Question) =>
  question.type === "boolean" ? BOOLEAN_OPTIONS : (question.options ?? []);

export interface Rules {
  monsters: number;
  hearts: number;
}

export type Pools = Record<Tier, Question[]>;

export interface Feedback {
  correct: boolean;
  choice: string;
  /** 這一下實際扣了幾滴；答錯是 0 */
  damage: number;
}

export interface Run extends Rules {
  /** 第幾隻：0 到 monsters - 1 是小怪，等於 monsters 是 Boss */
  stage: number;
  /** 眼前這隻（Boss 是這一階段）剩幾滴；0 = 剛被打倒，等按下一步 */
  hp: number;
  /** Boss 還在護盾階段 */
  shield: boolean;
  /** 剩幾顆心 */
  life: number;
  weapon: Weapon | null;
  question: Question | null;
  feedback: Feedback | null;
  result: "win" | "lose" | null;
  decks: Record<Tier, QuestionDeck | null>;
  /** 尚需等幾回合。舊存檔沒有這一欄，視為全部就緒。 */
  cooldowns?: Partial<Record<Weapon, number>>;
}

/** 要當場判對錯：只出選擇、是非與填空，再照難度上限分成兩疊 */
export function poolsOf(bank: Question[], cap: Difficulty): Pools {
  const pools: Pools = { light: [], heavy: [] };
  for (const question of bank) {
    if (question.type !== "short" && withinCap(question, cap)) pools[difficultyOf(question) === "hard" ? "heavy" : "light"].push(question);
  }
  return pools;
}

/** 保留冷卻中的招式，讓玩家看到還要等幾回合 */
export const weaponsOf = (pools: Pools) => WEAPONS.filter((weapon) => pools[TIER[weapon]].length > 0);

export const isBoss = (run: Pick<Run, "stage" | "monsters">) => run.stage >= run.monsters;

/** 這一隻（或 Boss 這一階段）滿血是幾滴 */
export const fullHp = (run: Pick<Run, "stage" | "monsters" | "shield">) =>
  !isBoss(run) ? MONSTER_HP : run.shield ? SHIELD : CORE;

export function startRun(rules: Rules): Run {
  return {
    ...rules,
    stage: 0,
    hp: MONSTER_HP,
    shield: true,
    life: rules.hearts,
    weapon: null,
    question: null,
    feedback: null,
    result: null,
    decks: { light: null, heavy: null },
    cooldowns: {},
  };
}

/** 選招式就從那一疊抽一題；整疊出完才重洗，所以題庫小也打得完 */
export function chooseWeapon(run: Run, weapon: Weapon, pools: Pools, random = Math.random): Run {
  if (run.result || run.question || run.hp === 0 || run.cooldowns?.[weapon]) return run;
  const tier = TIER[weapon];
  const { item, deck } = drawFromDeck(pools[tier], run.decks[tier], random);
  if (!item) return run;
  return { ...run, weapon, question: item, decks: { ...run.decks, [tier]: deck } };
}

function tickCooldowns(run: Run, used?: Weapon) {
  const cooldowns: Partial<Record<Weapon, number>> = {};
  for (const weapon of WEAPONS) {
    const left = (run.cooldowns?.[weapon] ?? 0) - 1;
    if (left > 0) cooldowns[weapon] = left;
  }
  if (used) cooldowns[used] = RULES[TIER[used]].cooldown;
  return cooldowns;
}

// 只有困難題的題庫可能兩招都在冷卻。
export function canRest(run: Run, pools: Pools) {
  const weapons = weaponsOf(pools);
  return !run.result && !run.question && run.hp > 0 && weapons.length > 0 && weapons.every((w) => run.cooldowns?.[w]);
}

export function rest(run: Run, pools: Pools): Run {
  return canRest(run, pools) ? { ...run, cooldowns: tickCooldowns(run) } : run;
}

export function answer(run: Run, choice: string): Run {
  if (run.result || !run.question || !run.weapon || run.feedback) return run;
  const cooldowns = tickCooldowns(run, run.weapon);
  if (choice !== run.question.answer) {
    const life = run.life - 1;
    return { ...run, cooldowns, life, feedback: { correct: false, choice, damage: 0 }, result: life > 0 ? null : "lose" };
  }
  const damage = Math.min(run.hp, RULES[TIER[run.weapon]].damage);
  const hp = run.hp - damage;
  const won = hp === 0 && isBoss(run) && !run.shield;
  return { ...run, cooldowns, hp, feedback: { correct: true, choice, damage }, result: won ? "win" : null };
}

/**
 * 看完回饋按下一步：收掉這題；眼前這隻倒了就往下走。
 * 走到 Boss 前有一個寶箱補一顆心；護盾打破換打核心。
 */
export function next(run: Run): Run {
  if (run.result || !run.feedback) return run;
  const cleared = { ...run, weapon: null, question: null, feedback: null };
  if (run.hp > 0) return cleared;
  if (isBoss(run)) return { ...cleared, shield: false, hp: CORE };
  const stage = run.stage + 1;
  if (stage < run.monsters) return { ...cleared, stage, hp: MONSTER_HP };
  return { ...cleared, stage, hp: SHIELD, shield: true, life: Math.min(run.hearts, run.life + 1) };
}

/** 輸了從眼前這隻重新挑戰：心補滿、這隻回滿血；Boss 從護盾重來 */
export function retry(run: Run): Run {
  if (run.result !== "lose") return run;
  return {
    ...run,
    cooldowns: {},
    life: run.hearts,
    shield: true,
    hp: isBoss(run) ? SHIELD : MONSTER_HP,
    weapon: null,
    question: null,
    feedback: null,
    result: null,
  };
}
