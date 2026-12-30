import { defaultCharacterId } from "./characters";
import { PLAYER_COLORS, type PlayerInput } from "./types";

/** 第 i 位玩家，避開前面用掉的顏色與角色 */
export function newPlayer(i: number, others: PlayerInput[]): PlayerInput {
  const usedColors = others.map((p) => p.color);
  const usedChars = others.map((p) => p.character);
  return {
    name: `玩家${i + 1}`,
    color:
      // 色盤照色系排，每次跳 7 格（20 色跳完不重複），相鄰的玩家才分得清
      PLAYER_COLORS.map((_, k) => PLAYER_COLORS[((i + k) * 7) % PLAYER_COLORS.length]).find((c) => !usedColors.includes(c)) ??
      PLAYER_COLORS[i % PLAYER_COLORS.length],
    character:
      Array.from({ length: 40 }, (_, k) => defaultCharacterId(i + k)).find((id) => !usedChars.includes(id)) ?? defaultCharacterId(i),
    difficulty: "normal",
  };
}

/** 補到 count 位；舊紀錄可能人數對不上、或缺角色。一位一位補，後面的人才避得開前面用掉的 */
export function fillPlayers(players: PlayerInput[], count: number): PlayerInput[] {
  const next: PlayerInput[] = [];
  for (let i = 0; i < count; i++) {
    const existing = players[i];
    next.push(existing ? { ...existing, character: existing.character || defaultCharacterId(i) } : newPlayer(i, next));
  }
  return next;
}
