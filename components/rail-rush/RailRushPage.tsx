"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from "react";
import { pages, type PageWithKey } from "@/app/pages.config";
import { usePause } from "@/components/molecules/PlayBar";
import { QuizCard } from "@/components/rail-rush/QuizCard";
import type { SceneProps } from "@/components/rail-rush/RailScene";
import { RailStage } from "@/components/rail-rush/RailStage";
import { SetupPanel } from "@/components/rail-rush/SetupPanel";
import { useRailGame } from "@/components/rail-rush/useRailGame";
import { IMPACT_MS } from "@/components/rail-rush/view";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { loadSounds, useSound } from "@/lib/hooks/useSound";
import { drawFromDeck, type QuestionDeck } from "@/lib/questions/deck";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import { activeQuestions, receiveSharedBank, useSelectedBank } from "@/lib/questions/library";
import type { Question } from "@/lib/questions/types";
import { obstacleAt, type Cell, type Game, type Obstacle } from "@/lib/rail-rush/game";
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

  const { level, bankId, cap, ordered, sound, setSound } = useRailStore();
  const saved = useSelectedBank(bankId);
  const deck = useRef<QuestionDeck | null>(null);
  const [asked, setAsked] = useState<{ round: number; target: Obstacle; question: Question } | null>(null);
  useSharedSetup("rail-rush", (setup) => {
    useRailStore.setState({
      level: setup.level,
      bankId: receiveSharedBank(setup.bank, setup.title),
      cap: setup.cap,
      ordered: setup.ordered ?? false,
    });
    setSetupOpen(true);
  });

  // 設定卡上現在的題庫與規則；round 是這一局開始時的那一份
  const draft = useMemo(
    () => ({ level, bankId, bank: saved ? activeQuestions(saved) : DEFAULT_QUESTIONS, cap, ordered }),
    [level, bankId, saved, cap, ordered],
  );
  const [round, setRound] = useState(draft);
  // 比內容：改了又改回來就不用重開。朗讀、注音、音效不在裡面，隨時改都能接著玩
  const changed = useMemo(() => JSON.stringify(draft) !== JSON.stringify(round), [draft, round]);
  const playable = useMemo(() => playableOf(round.bank, round.cap), [round]);

  // 答題、暫停或開視窗時火車停住，關掉接著開
  const covered = setupOpen || pause.frozen;
  const rail = useRailGame(round.level, covered || asked !== null, firstMap);
  // 換了一局，上一局的題目就不算
  if (asked && asked.round !== rail.round) setAsked(null);
  const sounds = useSound();
  const { countdown, game, scene } = rail;
  useEffect(() => {
    if (sound && scene === "play") loadSounds("chop", "rail-track", "rail-depart", "rail-connect");
  }, [sound, scene]);

  useEffect(() => {
    if (!sound) return;
    if (scene === "play" && countdown > 0) sounds.playCountdownTick();
    // 只在倒數數字變的時候響
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown, scene]);
  useEffect(() => {
    if (!sound || scene !== "crash") return;
    // 對上畫面撞下去的那一刻
    const id = setTimeout(sounds.playWrongSound, IMPACT_MS);
    return () => clearTimeout(id);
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
    };
  }, [sound, rail.round, stopFile]);

  const press = (cell: Cell) => {
    const event = rail.press(cell);
    if (!sound || !event) return;
    if (event === "clear") sounds.playChopSound();
    else if (event === "rail") sounds.playFile("rail-track");
    else sounds.playWrongSound();
  };
  /** 放鐵軌直接放；樹和石頭先答一題 */
  const onTap = (cell: Cell) => {
    if (covered || !rail.tappable) return;
    const target = rail.tappable ? obstacleAt(game, cell) : undefined;
    if (!target) return press(cell);
    const drawn = drawFromDeck(playable, deck.current, Math.random, round.ordered);
    deck.current = drawn.deck;
    if (drawn.item) setAsked({ round: rail.round, target, question: drawn.item });
  };

  const begin = () => {
    if (changed) deck.current = null;
    setRound(draft);
    rail.start(draft.level);
    setSetupOpen(false);
    setStarted(true);
  };
  /** 回到剛才那一局；題庫與規則改回這一局用的 */
  const resume = () => {
    useRailStore.setState({ level: round.level, bankId: round.bankId, cap: round.cap, ordered: round.ordered });
    setSetupOpen(false);
  };
  const decided = scene === "arrive" || scene === "crash";
  const panel =
    !started || decided ? (
      <SetupPanel
        playing={started}
        startLabel="開始遊戲"
        onStart={begin}
        cancel={decided ? { label: "回到結果", onClick: resume } : undefined}
      />
    ) : changed ? (
      <SetupPanel
        playing
        startLabel="重新開始"
        onStart={begin}
        cancel={{ label: "不改了，繼續", onClick: resume }}
        note="改了題庫或規則，要重新開始"
      />
    ) : (
      <SetupPanel playing startLabel="繼續遊戲" onStart={resume} note="火車停著等" />
    );

  const exit = () => {
    deck.current = null;
    setAsked(null);
    setRound(draft);
    rail.reset(draft.level);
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
          onRestart: rail.restart,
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
          onTap={onTap}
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
    </PageTemplate>
  );
}
