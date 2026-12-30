import { clearReview } from "@/lib/questions/review";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { adoptLegacyBank } from "@/lib/questions/library";
import { fillPlayers } from "./players";
import { defaultRng } from "./rng";
import {
  answerCardQuiz,
  answerPassStart,
  answerQuestion,
  checkEnd,
  confirmPurchase,
  endGame,
  drawAndApplyCard,
  resolveCardDice,
  rollCardDice,
  startGame,
  takeTurn,
} from "./rules";
import { resumeRound } from "./round";
import {
  DEFAULT_SETTINGS,
  fixedRules,
  type GameSettings,
  type GameState,
  type PlayerInput,
  type Question,
} from "./types";

interface MonopolyStore {
  game: GameState | null;
  draftSettings: GameSettings;
  /** 選用的共用題庫（lib/questions/library）；null 用預設題庫 */
  bankId: string | null;
  draftPlayers: PlayerInput[];
  /** 這一局開始時選的題庫，「不改了，繼續」改回它；舊 persist 沒有 = 不動 */
  roundBankId?: string | null;
  /** 遊戲中打開設定的時刻；限時的局從這裡停錶，重整也算暫停中 */
  pausedAt: number | null;
  /** 遊戲中增減過玩家：人對不上原本的棋子，要重新開始 */
  rosterChanged: boolean;
  selectBank: (id: string | null) => void;
  updateSettings: (patch: Partial<GameSettings>) => void;
  setPlayers: (players: PlayerInput[]) => void;
  /** 新增或移除玩家 */
  setRoster: (players: PlayerInput[]) => void;
  /** 用設定頁選好的題目開局 */
  begin: (questions: Question[]) => void;
  /** 題庫、玩家、規則都照這一局，從頭開始 */
  restart: () => void;
  pause: () => void;
  /** 回到這一局：停掉的時間補回去，題庫與規則改回這一局用的，玩家的名字與頭像照新的 */
  resume: () => void;
  roll: () => void;
  answer: (correct: boolean) => void;
  answerPassStart: (correct: boolean) => void;
  confirm: (accept: boolean) => void;
  resolveCard: () => void;
  rollCardDice: () => void;
  resolveCardDice: () => void;
  answerCardQuiz: (correct: boolean) => void;
  endIfTimeUp: () => void;
  /** 老師從頂列直接結束、進結算 */
  endNow: () => void;
}

const now = () => Date.now();

/** v1 起始金額改成可設定；v2 匯入的題庫搬進各遊戲共用的清單，這裡只記選哪份；v4 金額固定、拿掉「最後存活者」 */
export function migrateMonopoly(persisted: unknown, version: number) {
  const s = persisted as {
    draftSettings?: GameSettings;
    draftQuestions?: Question[];
    bankId?: string | null;
    game?: GameState | null;
    pausedAt?: number | null;
  };
  if (version < 1 && s.draftSettings) {
    s.draftSettings = { ...s.draftSettings, startingMoney: 8000 };
  }
  if (version < 2) {
    // 舊版有匯入過就是在用自訂題庫
    s.bankId = adoptLegacyBank("legacy-monopoly", "大富翁自訂題庫", s.draftQuestions);
    delete s.draftQuestions;
  }
  if (version < 4) {
    if (s.draftSettings) s.draftSettings = fixedRules(s.draftSettings);
    if (s.game) {
      // 玩到一半的「最後存活者」改成限時，從現在開始算，不會一打開就結束
      const endless = (s.game.settings.endCondition.type as string) === "lastOneStanding";
      s.game = {
        ...s.game,
        settings: fixedRules(s.game.settings),
        startedAt: endless ? (s.pausedAt ?? now()) : s.game.startedAt,
      };
    }
  }
  return s;
}

export const useMonopolyStore = create<MonopolyStore>()(
  persist(
    (set, get) => ({
      game: null,
      draftSettings: DEFAULT_SETTINGS,
      bankId: null,
      // 一開始就排好：設定卡寫在 HTML 裡，不能等瀏覽器補
      draftPlayers: fillPlayers([], DEFAULT_SETTINGS.playerCount),
      pausedAt: null,
      rosterChanged: false,

      selectBank: (bankId) => set({ bankId }),
      updateSettings: (patch) =>
        // 換結束條件時，土地與房子的加分跟著局長變
        set((s) => ({ draftSettings: fixedRules({ ...s.draftSettings, ...patch }) })),
      setPlayers: (players) => set({ draftPlayers: players }),
      setRoster: (players) =>
        set((s) => ({
          draftPlayers: players,
          draftSettings: fixedRules({ ...s.draftSettings, playerCount: players.length }),
          rosterChanged: true,
        })),

      begin: (questions) => {
        const { draftSettings, draftPlayers, bankId } = get();
        if (questions.length === 0 || draftPlayers.length < 2) return;
        clearReview("monopoly");
        set({
          game: startGame(draftSettings, questions, draftPlayers, now()),
          roundBankId: bankId,
          pausedAt: null,
          rosterChanged: false,
        });
      },
      restart: () => {
        const g = get().game;
        clearReview("monopoly");
        if (g) set({ game: startGame(g.settings, g.questions, g.players, now()), pausedAt: null });
      },
      pause: () => set((s) => ({ pausedAt: s.pausedAt ?? now() })),
      resume: () =>
        set((s) => {
          if (!s.game) return { pausedAt: null };
          const game = resumeRound(s.game, s.rosterChanged ? null : s.draftPlayers, s.pausedAt, now());
          return {
            game,
            pausedAt: null,
            rosterChanged: false,
            bankId: s.roundBankId === undefined ? s.bankId : s.roundBankId,
            draftSettings: game.settings,
            draftPlayers: game.players.map(({ name, color, character, difficulty }) => ({ name, color, character, difficulty })),
          };
        }),

      roll: () => {
        const g = get().game;
        if (!g || g.phase !== "playing" || g.pendingAction) return;
        set({ game: takeTurn(g, defaultRng, now()) });
      },
      answer: (correct) => {
        const g = get().game;
        if (!g) return;
        set({ game: answerQuestion(g, correct, now()) });
      },
      answerPassStart: (correct) => {
        const g = get().game;
        if (!g) return;
        set({ game: answerPassStart(g, correct, defaultRng, now()) });
      },
      confirm: (accept) => {
        const g = get().game;
        if (!g) return;
        set({ game: confirmPurchase(g, accept, now()) });
      },
      resolveCard: () => {
        const g = get().game;
        if (!g) return;
        set({ game: drawAndApplyCard(g, defaultRng, now()) });
      },
      rollCardDice: () => {
        const g = get().game;
        if (!g) return;
        set({ game: rollCardDice(g, defaultRng) });
      },
      resolveCardDice: () => {
        const g = get().game;
        if (!g) return;
        set({ game: resolveCardDice(g, defaultRng, now()) });
      },
      answerCardQuiz: (correct) => {
        const g = get().game;
        if (!g) return;
        set({ game: answerCardQuiz(g, correct, now()) });
      },
      // 時間到結束條件：由右上角倒數計時器歸零時呼叫，主動把遊戲收尾。
      // （平時結束判定只在擲骰／回合結束觸發，沒人操作時不會自動結束）
      endIfTimeUp: () => {
        const g = get().game;
        if (!g || g.phase !== "playing" || get().pausedAt !== null) return;
        if (g.settings.endCondition.type !== "time") return;
        const next = checkEnd(g, now());
        if (next.phase === "gameover") set({ game: next });
      },
      endNow: () => {
        const g = get().game;
        if (g) set({ game: endGame(g) });
      },
    }),
    {
      name: "monopoly-game",
      // v1：起始金額開放老師設定。v0 時它不能改、畫面一律當 8000，
      // 但 persist 裡可能還留著更早的預設 15000，升級時統一換成 8000
      version: 4,
      migrate: migrateMonopoly as never,
    },
  ),
);
