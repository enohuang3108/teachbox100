import { shuffleQuestions } from "@/lib/questions/deck";
import type { Rng } from "@/lib/monopoly/rng";
import { withinCap, type Difficulty, type Question } from "@/lib/questions/types";

export type Side = "red" | "blue";
export type Phase = "ready" | "countdown" | "quiz" | "over";
export type Result = Side | "draw";
/** 強化彈的樣子：火隕石或閃電，威力一樣，只是演出不同 */
export type Power = "meteor" | "lightning";

export const SIDES: Side[] = ["red", "blue"];
export const BOOLEAN_OPTIONS = ["是", "否"];
/** 耐久只給這幾種：剛好排成 4 或 5 顆愛心、每顆切 1／2／4 份，每扣一點都少一樣大的一塊 */
export const DURABILITY_OPTIONS = [5, 8, 10, 16, 20];
export const DEFAULT_DURABILITY = 10;

/** 舊版存的任意耐久（例如 15）對到最接近的選項，一樣近取大的 */
export const nearestDurability = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value)
    ? DURABILITY_OPTIONS.reduce((best, option) => (Math.abs(option - value) <= Math.abs(best - value) ? option : best))
    : DEFAULT_DURABILITY;

/** 耐久畫成幾顆愛心、每顆切幾份 */
export function heartsOf(durability: number) {
  const hearts = durability % 5 === 0 ? 5 : 4;
  return { hearts, per: durability / hearts };
}
export const MIN_QUESTIONS = 6;
/** 連對到第幾題那發是強化彈 */
export const STRONG_STREAK = 3;
export const STRONG_DAMAGE = 2;
/** 強化彈演出時，兩隊都停止作答的秒數 */
export const CAST_SECONDS = 7;
/** 答對停一下顯示對錯就換題；答錯停久一點看正解 */
const CORRECT_PAUSE = 1;
const WRONG_PAUSE = 3;

export interface Rules {
  durability: number;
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
  streak: number;
  /** 下一發強化彈是什麼；開局抽一次，每打出一發強化彈再抽 */
  power: Power;
}

/** 一發砲彈；3D 場景照 id 依序播放，不回頭影響勝負 */
export interface Shot {
  id: number;
  from: Side;
  damage: number;
  /** 連對第三發；耐久只剩 1 時實際只扣 1，但場景仍照強化彈播 */
  strong: boolean;
  /** 這發打完對方城堡就倒了 */
  final: boolean;
  /** 強化彈才有 */
  power?: Power;
}

export interface GameState {
  rules: Rules;
  phase: Phase;
  countdown: number | null;
  ready: Record<Side, boolean>;
  lanes: Record<Side, Lane>;
  /** 各隊自己城堡剩下的耐久 */
  durability: Record<Side, number>;
  shots: Shot[];
  /** 有一隊正在放強化彈：演完之前兩隊都不能作答 */
  casting: { side: Side; seconds: number } | null;
  result: Result | null;
}

export const other = (side: Side): Side => (side === "red" ? "blue" : "red");

export const optionsOf = (question: Question) =>
  question.type === "boolean" ? BOOLEAN_OPTIONS : (question.options ?? []);

export function playableOf(bank: Question[], cap: Difficulty = "hard") {
  return bank.filter((question) => question.type !== "short" && withinCap(question, cap));
}

export const canStart = (bank: Question[], cap: Difficulty) =>
  playableOf(bank, cap).length >= MIN_QUESTIONS;

function queuesFor(bank: Question[], cap: Difficulty, rng: Rng) {
  const pool = playableOf(bank, cap);
  const red = shuffleQuestions(pool, rng);
  const blue = shuffleQuestions(pool, rng);
  if (red.length > 1 && red[0]?.id === blue[0]?.id) {
    const different = blue.findIndex((question) => question.id !== red[0]?.id);
    if (different > 0) [blue[0], blue[different]] = [blue[different], blue[0]];
  }
  return { red, blue };
}

const rollPower = (rng: Rng): Power => (rng() < 0.5 ? "meteor" : "lightning");

function lane(queue: Question[], rng: Rng): Lane {
  return {
    queue,
    index: 0,
    current: queue[0] ?? null,
    waiting: false,
    exhausted: queue.length === 0,
    cooldown: 0,
    feedback: null,
    streak: 0,
    power: rollPower(rng),
  };
}

export function createGame(bank: Question[], cap: Difficulty, rules: Rules, rng: Rng): GameState {
  const queues = queuesFor(bank, cap, rng);
  return {
    rules,
    phase: "ready",
    countdown: null,
    ready: { red: false, blue: false },
    lanes: { red: lane(queues.red, rng), blue: lane(queues.blue, rng) },
    durability: { red: rules.durability, blue: rules.durability },
    shots: [],
    casting: null,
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

function over(state: GameState, result: Result): GameState {
  return { ...state, phase: "over", countdown: null, result };
}

/** 比剩下的耐久，多的獲勝 */
function byDurability(state: GameState): Result {
  const { red, blue } = state.durability;
  return red === blue ? "draw" : red > blue ? "red" : "blue";
}

/** 老師手動結束本局 */
export function endGame(state: GameState): GameState {
  if (state.phase === "over") return state;
  return over(state, byDurability(state));
}

function judgeExhausted(state: GameState): GameState {
  if (state.phase === "over" || !state.lanes.red.exhausted || !state.lanes.blue.exhausted) {
    return state;
  }
  return over(state, byDurability(state));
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

export function answerQuestion(state: GameState, side: Side, choice: string, rng: Rng = Math.random): GameState {
  const laneState = state.lanes[side];
  if (state.phase !== "quiz" || !laneState.current || laneState.cooldown > 0 || laneState.feedback) {
    return state;
  }
  if (state.casting) return state;

  const correct = choice === laneState.current.answer;
  if (!correct) {
    return {
      ...state,
      lanes: {
        ...state.lanes,
        [side]: { ...laneState, feedback: { correct, choice }, cooldown: WRONG_PAUSE, streak: 0 },
      },
    };
  }

  const strong = laneState.streak + 1 >= STRONG_STREAK;
  const target = other(side);
  const left = Math.max(0, state.durability[target] - (strong ? STRONG_DAMAGE : 1));
  const damage = state.durability[target] - left;
  const next: GameState = {
    ...state,
    lanes: {
      ...state.lanes,
      [side]: {
        ...laneState,
        feedback: { correct, choice },
        cooldown: CORRECT_PAUSE,
        streak: strong ? 0 : laneState.streak + 1,
        power: strong ? rollPower(rng) : laneState.power,
      },
    },
    durability: { ...state.durability, [target]: left },
    casting: strong ? { side, seconds: CAST_SECONDS } : state.casting,
    shots: [...state.shots, {
        id: state.shots.length,
        from: side,
        damage,
        strong,
        final: left === 0,
        ...(strong && { power: laneState.power }),
      }],
  };
  return left === 0 ? over(next, side) : next;
}

export function tickCasting(state: GameState): GameState {
  if (!state.casting) return state;
  const seconds = state.casting.seconds - 1;
  return { ...state, casting: seconds > 0 ? { ...state.casting, seconds } : null };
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
