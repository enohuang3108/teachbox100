import { shuffleQuestions } from "@/lib/questions/deck";
import type { Rng } from "@/lib/monopoly/rng";
import { withinCap, type Difficulty, type Question } from "@/lib/questions/types";

export type Side = "red" | "blue";
export type Mode = "versus" | "coop";
export type Phase = "ready" | "countdown" | "quiz" | "over";
/** 比賽是獲勝隊或平手；合作是過關或失敗 */
export type Result = Side | "draw" | "win" | "lose";

export const SIDES: Side[] = ["red", "blue"];
export const BOOLEAN_OPTIONS = ["是", "否"];
export const MONSTER_OPTIONS = [3, 5, 8] as const;
export const HEART_OPTIONS = [1, 2, 3, 4, 5] as const;
export const MAX_HP = 3;
/** 答對停一下讓學生看到怪物被打，答錯停久一點看正解 */
const CORRECT_PAUSE = 1;
const WRONG_PAUSE = 3;

export interface Rules {
  mode: Mode;
  monsters: number;
  hearts: number;
}

export interface Foe {
  /** 第幾隻，也就是已經打倒幾隻 */
  index: number;
  hp: number;
}

export interface Feedback {
  correct: boolean;
  choice: string;
}

export interface Lane {
  queue: Question[];
  index: number;
  current: Question | null;
  /** 下一題與對方目前題目相同時先不顯示，等對方換題 */
  waiting: boolean;
  exhausted: boolean;
  cooldown: number;
  feedback: Feedback | null;
}

export interface GameState {
  rules: Rules;
  phase: Phase;
  countdown: number | null;
  ready: Record<Side, boolean>;
  lanes: Record<Side, Lane>;
  /** 合作模式兩隊共用一隻怪物與一條心，兩個欄位永遠一樣（見 shared） */
  foes: Record<Side, Foe>;
  hearts: Record<Side, number>;
  result: Result | null;
}

export const other = (side: Side): Side => (side === "red" ? "blue" : "red");

export const optionsOf = (question: Question) =>
  question.type === "boolean" ? BOOLEAN_OPTIONS : (question.options ?? []);

export function playableOf(bank: Question[], cap: Difficulty = "hard") {
  return bank.filter((question) => question.type !== "short" && withinCap(question, cap));
}

/** 前面的怪物 1 滴血，越後面越硬，最後一隊最多 3 滴；兩隊遇到同一排怪物才公平 */
export const monsterHp = (index: number, total: number) =>
  Math.min(MAX_HP, 1 + Math.floor((MAX_HP * index) / total));

/** 全部答對時打完所有怪物要幾題 */
export const questionsNeeded = (monsters: number) =>
  Array.from({ length: monsters }, (_, index) => monsterHp(index, monsters)).reduce(
    (sum, hp) => sum + hp,
    0,
  );

/** 開局至少要的題數：打完全部怪物，再留答錯到只剩一顆心的題目，心才有意義 */
export const minQuestions = (rules: Pick<Rules, "monsters" | "hearts">) =>
  questionsNeeded(rules.monsters) + rules.hearts - 1;

function queuesFor(bank: Question[], cap: Difficulty, mode: Mode, rng: Rng) {
  const pool = playableOf(bank, cap);
  if (mode === "coop") {
    // 兩隊一起闖關，各答一半、不重複
    const dealt = shuffleQuestions(pool, rng);
    return {
      red: dealt.filter((_, index) => index % 2 === 0),
      blue: dealt.filter((_, index) => index % 2 === 1),
    };
  }
  const red = shuffleQuestions(pool, rng);
  const blue = shuffleQuestions(pool, rng);
  if (red.length > 1 && red[0]?.id === blue[0]?.id) {
    const different = blue.findIndex((question) => question.id !== red[0]?.id);
    if (different > 0) [blue[0], blue[different]] = [blue[different], blue[0]];
  }
  return { red, blue };
}

function lane(queue: Question[]): Lane {
  return {
    queue,
    index: 0,
    current: queue[0] ?? null,
    waiting: false,
    exhausted: queue.length === 0,
    cooldown: 0,
    feedback: null,
  };
}

export function createGame(
  bank: Question[],
  cap: Difficulty,
  rules: Rules,
  rng: Rng,
): GameState {
  const queues = queuesFor(bank, cap, rules.mode, rng);
  const foe = { index: 0, hp: monsterHp(0, rules.monsters) };
  return {
    rules,
    phase: "ready",
    countdown: null,
    ready: { red: false, blue: false },
    lanes: { red: lane(queues.red), blue: lane(queues.blue) },
    foes: { red: foe, blue: foe },
    hearts: { red: rules.hearts, blue: rules.hearts },
    result: null,
  };
}

export function markReady(state: GameState, side: Side): GameState {
  if (state.phase !== "ready" || state.ready[side]) return state;
  const ready = { ...state.ready, [side]: true };
  if (ready.red && ready.blue) return { ...state, ready, phase: "countdown", countdown: 3 };
  return { ...state, ready };
}

export function tickCountdown(state: GameState): GameState {
  if (state.phase !== "countdown" || state.countdown === null) return state;
  if (state.countdown > 1) return { ...state, countdown: state.countdown - 1 };
  return { ...state, phase: "quiz", countdown: null };
}

/** 比賽各算各的；合作時一隊改了，另一隊也跟著改 */
function shared<T>(state: GameState, record: Record<Side, T>, side: Side, value: T) {
  return state.rules.mode === "coop" ? { red: value, blue: value } : { ...record, [side]: value };
}

function over(state: GameState, result: Result): GameState {
  return { ...state, phase: "over", countdown: null, result };
}

function judgeExhausted(state: GameState): GameState {
  if (state.phase === "over" || !state.lanes.red.exhausted || !state.lanes.blue.exhausted) {
    return state;
  }
  if (state.rules.mode === "coop") return over(state, "lose");
  const { foes, hearts } = state;
  const result =
    foes.red.index !== foes.blue.index
      ? foes.red.index > foes.blue.index ? "red" : "blue"
      : hearts.red !== hearts.blue
        ? hearts.red > hearts.blue ? "red" : "blue"
        : "draw";
  return over(state, result);
}

function revealWaiting(lanes: Record<Side, Lane>, side: Side) {
  const current = lanes[side];
  if (!current.waiting || current.exhausted) return lanes;
  const candidate = current.queue[current.index] ?? null;
  if (candidate && candidate.id === lanes[other(side)].current?.id) return lanes;
  return {
    ...lanes,
    [side]: { ...current, current: candidate, waiting: false, exhausted: candidate === null },
  };
}

function advanceLane(state: GameState, side: Side): GameState {
  const current = state.lanes[side];
  const index = current.index + 1;
  const queue = [...current.queue];
  const opposingId = state.lanes[other(side)].current?.id;
  let candidate = queue[index] ?? null;
  if (candidate?.id === opposingId) {
    const alternate = queue.findIndex(
      (question, position) => position > index && question.id !== opposingId,
    );
    if (alternate > index) {
      [queue[index], queue[alternate]] = [queue[alternate], queue[index]];
      candidate = queue[index];
    }
  }
  const collision = candidate !== null && candidate.id === opposingId;
  let lanes: Record<Side, Lane> = {
    ...state.lanes,
    [side]: {
      ...current,
      queue,
      index,
      current: collision ? null : candidate,
      waiting: collision,
      exhausted: candidate === null,
      cooldown: 0,
      feedback: null,
    },
  };
  lanes = revealWaiting(lanes, other(side));
  lanes = revealWaiting(lanes, side);
  return judgeExhausted({ ...state, lanes });
}

export function answerQuestion(state: GameState, side: Side, choice: string): GameState {
  const laneState = state.lanes[side];
  if (state.phase !== "quiz" || !laneState.current || laneState.cooldown > 0 || laneState.feedback) {
    return state;
  }

  const correct = choice === laneState.current.answer;
  const lanes = {
    ...state.lanes,
    [side]: {
      ...laneState,
      feedback: { correct, choice },
      cooldown: correct ? CORRECT_PAUSE : WRONG_PAUSE,
    },
  };

  if (!correct) {
    const left = state.hearts[side] - 1;
    const next = { ...state, lanes, hearts: shared(state, state.hearts, side, left) };
    if (left > 0) return next;
    return over(next, state.rules.mode === "coop" ? "lose" : other(side));
  }

  const foe = state.foes[side];
  const defeated = foe.hp <= 1;
  const index = defeated ? foe.index + 1 : foe.index;
  const hit: Foe = {
    index,
    hp: defeated ? monsterHp(index, state.rules.monsters) : foe.hp - 1,
  };
  const next = { ...state, lanes, foes: shared(state, state.foes, side, hit) };
  if (index < state.rules.monsters) return next;
  return over(next, state.rules.mode === "coop" ? "win" : side);
}

export function tickCooldown(state: GameState, side: Side): GameState {
  if (state.phase !== "quiz") return state;
  const laneState = state.lanes[side];
  if (laneState.cooldown <= 0) return judgeExhausted(state);
  if (laneState.cooldown > 1) {
    return {
      ...state,
      lanes: { ...state.lanes, [side]: { ...laneState, cooldown: laneState.cooldown - 1 } },
    };
  }
  return advanceLane(state, side);
}
