"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { usePause } from "@/components/molecules/PlayBar";
import { QuizCard } from "@/components/rail-rush/QuizCard";
import type { SceneProps, Work } from "@/components/rail-rush/RailScene";
import { RailStage } from "@/components/rail-rush/RailStage";
import { SetupPanel } from "@/components/rail-rush/SetupPanel";
import { TeamLobby } from "@/components/rail-rush/TeamLobby";
import { useTeamHost } from "@/components/rail-rush/useTeamHost";
import { useRailGame } from "@/components/rail-rush/useRailGame";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { loadSounds, useSound } from "@/lib/hooks/useSound";
import { drawFromDeck, type QuestionDeck } from "@/lib/questions/deck";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { countPlay } from "@/lib/library/follow";
import { activeQuestions, receiveSharedBank, useSelectedBank } from "@/lib/questions/library";
import type { Question } from "@/lib/questions/types";
import { obstacleAt, type Cell, type Game, type Obstacle } from "@/lib/rail-rush/game";
import { openRoom, stayInRoom, useRailRoom } from "@/lib/rail-rush/room";
import { useRailStore } from "@/lib/rail-rush/store";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { playableOf } from "@/lib/territory/rules";

const pageInfo: PageWithKey = { ...pages["rail-rush"], key: "rail-rush" };

/** 火車停站時車頭在 path 的第幾格，對應 lib/rail-rush/game.ts 的 createGame */
const START_HEAD = 2;

/** 3D 由路由傳進來 */
export interface RailScene3D {
  Scene: ComponentType<SceneProps>;
  /** 自己引擎的畫布：伺服器 HTML 就有，所以跟場景元件分開傳 */
  canvas?: (started: boolean) => ReactNode;
  /** React 之前就先畫了的那張地圖 */
  firstMap?: () => Game;
}

export function RailRushPage({ Scene, canvas, firstMap }: RailScene3D) {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
  const pause = usePause();

  const { mode, speed, stages, bankId, cap, ordered, sound, setSound } = useRailStore();
  const saved = useSelectedBank(bankId);
  const deck = useRef<QuestionDeck | null>(null);
  const [asked, setAsked] = useState<{ round: number; target: Obstacle; question: Question } | null>(null);
  useSharedSetup("rail-rush", (setup) => {
    useRailStore.setState({
      mode: setup.mode ?? "solo",
      speed: setup.speed,
      stages: setup.stages,
      bankId: receiveSharedBank(setup.bank, setup.title),
      cap: setup.cap,
      ordered: setup.ordered ?? false,
    });
    setSetupOpen(true);
  });

  // 設定卡上現在的題庫與規則；round 是這一局開始時的那一份
  const draft = useMemo(
    () => ({ mode, speed, stages, bankId, bank: saved ? activeQuestions(saved) : DEFAULT_QUESTIONS, cap, ordered }),
    [mode, speed, stages, bankId, saved, cap, ordered],
  );
  const [round, setRound] = useState(draft);
  // 比內容：改了又改回來就不用重開。朗讀、注音、音效不在裡面，隨時改都能接著玩
  const changed = useMemo(() => JSON.stringify(draft) !== JSON.stringify(round), [draft, round]);
  const playable = useMemo(() => playableOf(round.bank, round.cap), [round]);

  // 暫停或開視窗時火車停住，關掉接著開；答題時火車照開
  const covered = setupOpen || pause.frozen;
  const team = round.mode === "team";
  /** 多人：開始前讓學生掃 QR 加入 */
  const [lobby, setLobby] = useState(false);
  const online = useRailRoom((s) => s.online);
  const code = useRailRoom((s) => s.code);
  useEffect(stayInRoom, []);
  // 一個學生都沒連著時火車停著等
  const alone = team && online === 0;
  const rail = useRailGame(round.mode, round.speed, round.stages, covered || alone, firstMap, online);
  // 換了一局，或答到一半火車出事、進站，這一題就不算
  if (asked && (asked.round !== rail.round || rail.scene !== "play")) setAsked(null);
  /** 正在答哪一格的題目，那一格就有工具在敲 */
  const work = useMemo<Work[]>(() => (asked ? [{ id: asked.target.id }] : []), [asked]);
  const sounds = useSound();
  const { countdown, game, scene } = rail;
  useEffect(() => {
    if (sound && scene === "play") loadSounds("chop", "rail-track", "rail-depart", "rail-connect", "rail-crash");
  }, [sound, scene]);

  useEffect(() => {
    if (!sound) return;
    if (scene === "play" && countdown > 0) sounds.playCountdownTick();
    // 只在倒數數字變的時候響
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown, scene]);
  useEffect(() => {
    if (!sound || scene !== "crash") return;
    // 減少動態時沒有出事的運鏡，直接響答錯
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return sounds.playWrongSound();
    // 一個檔就是整段：往前衝、出軌、倒地，照 IMPACT_MS 對好的
    sounds.stopFile("rail-depart");
    sounds.playFile("rail-crash");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);
  useEffect(() => {
    // 火車真的走出第一格才鳴笛，不是倒數完那一刻
    if (sound && game.head === START_HEAD + 1 && !game.connected) sounds.playFile("rail-depart");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.head]);
  useEffect(() => {
    if (!sound || !game.connected) return;
    // 兩聲都是汽笛，剛開動就接通時只留接通
    sounds.stopFile("rail-depart");
    sounds.playFile("rail-connect");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.connected]);
  const { stopFile } = sounds;
  useEffect(() => {
    if (!sound) return;
    // 關掉音效、重新開始或離開這一局，汽笛就停
    return () => {
      stopFile("rail-depart");
      stopFile("rail-connect");
      stopFile("rail-crash");
    };
  }, [sound, rail.round, stopFile]);

  const press = (cell: Cell, quiet = false) => {
    const event = rail.press(cell);
    if (!sound || !event || (quiet && event.startsWith("no"))) return;
    if (event === "clear") sounds.playChopSound();
    else if (event === "rail") sounds.playFile("rail-track");
    else sounds.playWrongSound();
  };
  const pull = (cell: Cell) => {
    if (rail.pull(cell) && sound) sounds.playChopSound();
  };
  const teamWork = useTeamHost({ active: started && team, rail, paused: covered || alone, playable, ordered: round.ordered, press, pull });
  /** 放鐵軌直接放；樹和石頭先答一題 */
  const onTap = (cell: Cell) => {
    if (covered || !rail.tappable) return;
    const target = rail.tappable ? obstacleAt(game, cell) : undefined;
    if (!target) return press(cell);
    if (asked) return; // 一次答一題；鐵軌可以邊答邊鋪
    const drawn = drawFromDeck(playable, deck.current, Math.random, round.ordered);
    deck.current = drawn.deck;
    if (drawn.item) setAsked({ round: rail.round, target, question: drawn.item });
  };

  const next = () => {
    if (draft.mode === "solo") return begin();
    setLobby(true);
    openRoom().catch(() => {}); // 連不上時等候室會寫出來
  };
  const begin = () => {
    setLobby(false);
    if (changed) deck.current = null;
    setRound(draft);
    if (draft.mode === "team") countPlay(draft.bankId);
    rail.start(draft.mode);
    setSetupOpen(false);
    setStarted(true);
  };
  /** 回到剛才那一局；題庫與規則改回這一局用的 */
  const resume = () => {
    useRailStore.setState({ mode: round.mode, speed: round.speed, stages: round.stages, bankId: round.bankId, cap: round.cap, ordered: round.ordered });
    setSetupOpen(false);
  };
  const decided = scene === "arrive" || scene === "crash";
  const panel =
    !started || decided ? (
      <SetupPanel
        playing={started}
        startLabel={draft.mode === "team" ? "讓學生加入" : "開始遊戲"}
        onStart={next}
        cancel={decided ? { label: "回到結果", onClick: resume } : undefined}
      />
    ) : changed ? (
      <SetupPanel
        playing
        startLabel={draft.mode === "team" ? "讓學生加入" : "重新開始"}
        onStart={next}
        cancel={{ label: "不改了，繼續", onClick: resume }}
        note="改了題庫或規則，要重新開始"
      />
    ) : (
      <SetupPanel playing startLabel="繼續遊戲" onStart={resume} note={team && code ? `火車停著等。房號 ${code}，晚到的人打開 /rail-rush/join 加入` : "火車停著等"} />
    );

  const exit = () => {
    deck.current = null;
    setAsked(null);
    setRound(draft);
    rail.reset();
    setStarted(false);
    setSetupOpen(true);
  };

  return (
    <PageTemplate
      page={pageInfo}
      setup={{
        open: hydrated && setupOpen,
        started,
        panel,
        onClose: resume,
        play: {
          pause,
          onSettings: () => setSetupOpen(true),
          sound,
          onSound: setSound,
          onRestart: () => rail.restart(),
          onExit: exit,
          phoneRow: true,
        },
      }}
    >
      {canvas?.(started)}
      {hydrated && (
        <RailStage
          Scene={Scene}
          rail={rail}
          started={started}
          work={team ? teamWork : work}
          paused={covered || alone}
          watch={team}
          alone={alone && scene === "play"}
          onTap={onTap}
          onPull={(cell) => !covered && pull(cell)}
          sound={sound}
          onSettings={() => setSetupOpen(true)}
          quiz={
            asked && (
              <QuizCard
                kind={asked.target.kind}
                question={asked.question}
                sound={sound}
                covered={covered}
                onDone={(correct) => {
                  setAsked(null);
                  if (correct) press(asked.target.cell);
                }}
              />
            )
          }
        />
      )}
      <TeamLobby open={lobby} onClose={() => setLobby(false)} onStart={begin} />
    </PageTemplate>
  );
}
