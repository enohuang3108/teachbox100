// 大富翁的自己引擎（主執行緒這一側）。會打進 <head> 的啟動程式，保持很小：不要引入 store
import { screenSize } from "@/lib/gl/early";
import { defineLiteUnit, setupPageView } from "@/lib/gl/lite-unit";
import { defaultCharacterId } from "@/lib/monopoly/characters";
import { PLAYER_COLORS } from "@/lib/monopoly/types";
import { SCENE, SCENE_SIZE } from "./generated/scene";

/** worker 畫棋盤要的玩家資料 */
export interface BoardPlayer { id: string; color: string; character: string; position: number; ownedTiles: number[]; houses: Record<number, number>; bankrupt: boolean }
/** 第一格要畫的局面；phase 是 setup（繞島）、playing（從正上方）、over（結算頁，沒有島） */
export interface FirstBoard { phase: "setup" | "playing" | "over"; players: BoardPlayer[] }

export const slim = ({ id, color, character, position, ownedTiles, houses, bankrupt }: BoardPlayer): BoardPlayer => ({ id, color, character, position, ownedTiles, houses, bankrupt });

/** 進行中的局、設定頁排好的玩家都要等 React 才讀得到：先從存檔拿，真的到了不一樣再改。預設的玩家照 SetupPanel 的 newPlayer */
export function firstBoard(): FirstBoard {
  try {
    const s = JSON.parse(localStorage.getItem("monopoly-game") ?? "null")?.state;
    if (s?.game) return { phase: s.game.phase === "gameover" ? "over" : "playing", players: s.game.players.map(slim) };
    const drafts = s?.draftPlayers as { color: string; character: string }[] | undefined, count = Number(s?.draftSettings?.playerCount) || 4;
    if (drafts?.length === count) return { phase: "setup", players: drafts.map((p, i) => fresh(i, p.color, p.character || defaultCharacterId(i))) };
  } catch {}
  return { phase: "setup", players: Array.from({ length: 4 }, (_, i) => fresh(i, PLAYER_COLORS[(i * 7) % PLAYER_COLORS.length], defaultCharacterId(i))) };
}
const fresh = (i: number, color: string, character: string): BoardPlayer => ({ id: `p${i}`, color, character, position: 0, ownedTiles: [], houses: {}, bankrupt: false });

/** 鏡頭框跟 IslandFrame 的 frame 一樣；舞台就是 svh，沒有最小高度 */
function view() {
  const v = { ...setupPageView(), height: screenSize().height };
  if (firstBoard().phase === "setup") return v;
  return { ...v, insets: v.width < 768 ? { top: 104, right: 4, bottom: 4, left: 4 } : { top: v.height >= v.width ? 48 : 32, right: 64, bottom: 8, left: 64 } };
}

export const monopoly = defineLiteUnit({ name: "monopoly", scene: { url: SCENE, size: SCENE_SIZE }, view, cap: 2, init: () => ({ first: firstBoard(), origin: location.origin }) });
