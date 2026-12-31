import {
  BONUS_KEYS,
  DEFAULT_SETTINGS,
  type GameSettings,
  type GameState,
  type PlayerInput,
  type Question,
} from "./types";

/** 沒填的補成預設值、欄位排固定順序：打開又關掉的選項才不會被當成改過 */
function rulesKey(settings: GameSettings, players: PlayerInput[]) {
  return JSON.stringify([
    {
      ...DEFAULT_SETTINGS,
      ordered: false,
      ...settings,
      bonuses: BONUS_KEYS.map((k) => settings.bonuses?.[k] ?? null),
    },
    settings.differentiated ? players.map((p) => p.difficulty ?? "normal") : null,
  ]);
}

/** 設定卡上的題庫與規則跟進行中的這一局一樣嗎？玩家的名字、顏色、角色隨時能改，不算在內 */
export function sameRound(
  game: GameState,
  settings: GameSettings,
  players: PlayerInput[],
  questions: Question[],
) {
  return (
    rulesKey(game.settings, game.players) === rulesKey(settings, players) &&
    JSON.stringify(game.questions) === JSON.stringify(questions)
  );
}

/** 從設定回到這一局：暫停的時間補進 startedAt；looks 是玩家的新名字與頭像，null 就不動 */
export function resumeRound(
  game: GameState,
  looks: PlayerInput[] | null,
  pausedAt: number | null,
  now: number,
): GameState {
  const paused = pausedAt === null ? 0 : now - pausedAt;
  return {
    ...game,
    startedAt: game.startedAt === null ? null : game.startedAt + paused,
    players:
      looks?.length === game.players.length
        ? game.players.map((p, i) => ({
            ...p,
            name: looks[i].name.trim() || p.name,
            color: looks[i].color,
            character: looks[i].character,
          }))
        : game.players,
  };
}
