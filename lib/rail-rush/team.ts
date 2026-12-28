/** 多人連線的規則與傳給平板的局面。老師的電腦是唯一跑遊戲的一台，平板只送「點哪一格」「選哪個答案」 */
import { createGame, type Cell, type Game, type MapSeed } from "./game";
import { MAX_PLAYERS, addPlayer, type JoinPayload, type Member } from "@/lib/live-room";
import type { Question } from "@/lib/questions/types";

/** 工具頭的顏色：學生照加入順序拿，超過 12 人從頭輪 */
export const TEAM_COLORS = [
  "#e2583a", "#4a86c9", "#f8b003", "#8a4fc0", "#ffffff", "#e8629a", "#22203a", "#1fa3a3", "#ff8a1f", "#8fd14f", "#7a4a2b", "#9fd6f2",
];
export const colorOf = (index: number) => TEAM_COLORS[index % TEAM_COLORS.length];

/**
 * 報到。名單滿了就把離線的人的位子讓給新的人：這裡的位子只決定工具顏色，沒有分數要留（計分板才要）。
 * 原地換人，其他人的順序不動，顏色才不會跟著變。沒位子就回傳原本那份。
 */
export function takeSeat(players: Member[], peerId: string, payload: JoinPayload, online: Set<string>): Member[] {
  const next = addPlayer(players, peerId, payload, online);
  if (next !== players || players.length < MAX_PLAYERS) return next;
  if (players.some((p) => p.id === peerId || p.uid === String(payload.uid))) return players;
  const away = players.findIndex((p) => !online.has(p.id));
  const [seated] = addPlayer([], peerId, payload);
  return away < 0 || !seated ? players : players.map((p, i) => (i === away ? seated : p));
}

/** 佔住一格之後幾秒沒答就放開 */
export const JOB_SECONDS = 30;

/** 有人正在做的一格 */
export interface Job {
  /** 障礙的 id */
  id: number;
  uid: string;
  question: Question;
  /** 還剩幾秒 */
  left: number;
}

/** 這個人可不可以開始做這一格：沒人在做、自己手上也沒有別的 */
export const canClaim = (jobs: Job[], uid: string, obstacle: number) => !jobs.some((job) => job.id === obstacle || job.uid === uid);

/** 過一秒；時間到的放開 */
export function age(jobs: Job[]): { jobs: Job[]; expired: Job[] } {
  const next = jobs.map((job) => ({ ...job, left: job.left - 1 }));
  return { jobs: next.filter((job) => job.left > 0), expired: next.filter((job) => job.left <= 0) };
}

// ---------- 地圖：只傳種子，兩邊各自排出同一張 ----------
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const newSeed = () => Math.floor(Math.random() * 2 ** 32);
export const createTeamGame = (map: MapSeed): Game => ({ ...createGame("team", seeded(map.seed), map.stage, map.avoid ?? undefined), origin: map });

// ---------- 局面：每次都送完整的一份，漏接或重連都不會走樣 ----------
export type TeamScene = "lobby" | "ready" | "play" | "arrive" | "crash";
/** 必須是純 JSON（trystero 的限制） */
export type Snapshot = {
  scene: TeamScene;
  map: MapSeed | null;
  /** 清掉的障礙 id */
  cleared: number[];
  /** 鐵軌，x、y 輪流排 */
  path: number[];
  head: number;
  wood: number;
  stone: number;
  /** 補給車拿過了 */
  supplied: boolean;
  connected: boolean;
  status: Game["status"];
  countdown: number;
  hold: number;
  stepMs: number;
  paused: boolean;
  /** 運鏡播完，結果出來了 */
  ended: boolean;
  /** 正在做的格子：障礙 id、第幾個學生（決定顏色） */
  jobs: [id: number, player: number][];
  zhuyin: boolean;
};

export const packGame = (game: Game) => {
  const map = game.origin ?? null;
  const left = new Set(game.obstacles.map((o) => o.id));
  return {
    map,
    cleared: !map ? [] : createdFrom(map).obstacles.filter((o) => !left.has(o.id)).map((o) => o.id),
    path: game.path.flatMap((c) => [c.x, c.y]),
    head: game.head, wood: game.wood, stone: game.stone, supplied: game.supplied, connected: game.connected, status: game.status,
  };
};

let cached: { key: string; game: Game } | null = null;
/** 同一張地圖一直是同一個物件：畫面靠 goal 是不是同一個判斷要不要重蓋 */
function createdFrom(map: MapSeed) {
  const id = JSON.stringify(map);
  if (cached?.key !== id) cached = { key: id, game: createTeamGame(map) };
  return cached.game;
}

/** 平板端：把收到的局面還原成跟老師那邊一樣的一局 */
export function unpackGame(s: Snapshot): Game | null {
  if (!s.map) return null;
  const base = createdFrom(s.map), gone = new Set(s.cleared);
  const path: Cell[] = [];
  for (let i = 0; i + 1 < s.path.length; i += 2) path.push({ x: s.path[i], y: s.path[i + 1] });
  return {
    ...base, path, obstacles: gone.size ? base.obstacles.filter((o) => !gone.has(o.id)) : base.obstacles,
    head: s.head, wood: s.wood, stone: s.stone, supplied: s.supplied, connected: s.connected, status: s.status,
  };
}

/** 一局裡會變的部分；倒數與暫停不算，平板才不用每秒重排整片格子 */
export const gameKey = (s: Snapshot) => JSON.stringify([s.map, s.cleared, s.path, s.head, s.wood, s.stone, s.supplied, s.connected, s.status]);
