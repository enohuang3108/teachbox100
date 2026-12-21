"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { Button } from "@/components/atoms/shadcn/button";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { DrawStage, SETUP_FRAME } from "@/components/draw/DrawStage";
import type { LadderView } from "@/components/draw/types";
import { useSetupRound } from "@/components/draw/useSetupRound";
import { LadderBoard } from "@/components/ladder/LadderBoard";
import { Lever } from "@/components/ladder/Lever";
import { ResultList } from "@/components/ladder/ResultList";
import { Contestant } from "@/components/ladder/Contestant";
import { SetupPanel } from "@/components/ladder/SetupPanel";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import {
  GAME_STAGE_ID,
  PageTemplate,
} from "@/components/templates/PageTemplate";
import { ui } from "@/lib/hooks/useSound";
import {
  buildLadder,
  groupLabels,
  parseNames,
  parseResults,
  trace,
  type Ladder,
} from "@/lib/ladder/game";
import { useLadderStore } from "@/lib/ladder/store";
import { cn } from "@/lib/utils";
import { defaultRng } from "@/lib/monopoly/rng";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { useMotionValue } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";

const pageInfo: PageWithKey = { ...pages.ladder, key: "ladder" };

/** 鏡頭框的範圍：扣掉頂列與右下的按鈕 */
const PLAY_FRAME =
  "inset-x-2 top-16 bottom-56 md:top-24 md:right-32 md:bottom-4 md:left-4 [#game-stage:fullscreen_&]:top-4";
/** 最後一顆到底後，停多久才把結果搬到畫面前 */
const PAUSE_MS = 900;
/** 出場卡停多久才能發射 */
const HERALD_MS = 1600;

const ROUND_BTN =
  "size-20 rounded-full p-0 text-base font-bold transition-transform duration-press ease-out active:scale-[0.97]";

interface Round {
  ladder: Ladder;
  names: string[];
  labels: string[];
}

export default function LadderPage() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const { names, mode, results, groupCount, hideResults, sound, setSound } =
    useLadderStore();
  const {
    open,
    show,
    started: entered,
    resume,
    panel,
  } = useSetupRound(
    { names, mode, results, groupCount, hideResults },
    useLadderStore.setState,
    () => redraw(),
  );
  useSharedSetup("ladder", (setup) => {
    useLadderStore.setState(setup);
    show();
  });

  const [round, setRound] = useState<Round | null>(null);
  const [revealed, setRevealed] = useState<number[]>([]);
  const [focus, setFocus] = useState<number | null>(null);
  /** 已經出發的人（點名字、爬下一位、同時進行），出發了就會爬到底 */
  const [started, setStarted] = useState<number[]>([]);
  /** 結果清單蓋在畫面前 */
  const [listed, setListed] = useState(false);
  /** 幾顆彈珠已經進到排隊的管子，全部進去才能發射 */
  const [loaded, setLoaded] = useState(0);
  const [failed, setFailed] = useState(false);
  const three = !failed;
  /** 正在出場的人；出場過的記在 heralded，不再出場第二次 */
  const [herald, setHerald] = useState<number | null>(null);
  const heralded = useRef(new Set<number>());

  // 每次開始或重畫都亂畫一張新的格子；名單與結果照設定
  const redraw = () => {
    const list = parseNames(names);
    const ladder = buildLadder(list.length, defaultRng);
    const labels =
      mode === "groups"
        ? groupLabels(list.length, groupCount, defaultRng)
        : parseResults(results);
    setRound({ ladder, names: list, labels });
    setRevealed([]);
    setFocus(null);
    setStarted([]);
    setListed(false);
    setLoaded(0);
    setHerald(null);
    heralded.current.clear();
  };

  const ends = useMemo(
    () => round?.names.map((_, i) => trace(round.ladder, i).end) ?? [],
    [round],
  );
  const resultOf = (player: number) => round!.labels[ends[player]];
  const players = round?.names.length ?? 0;
  const next = round?.names.findIndex((_, i) => !started.includes(i)) ?? -1;

  const onTraced = (finished: number[]) => {
    const fresh = finished.filter((p) => !revealed.includes(p));
    if (!fresh.length) return;
    setRevealed((r) => [...r, ...fresh]);
    if (sound) ui.play(three ? "select" : "reward");
  };
  const finished = players > 0 && revealed.length === players;
  useEffect(() => {
    if (!finished) return;
    const timer = window.setTimeout(() => setListed(true), PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [finished]);
  const ready = !three || (players > 0 && loaded === players && herald === null);
  // 彈珠還沒全部進管子時不能出發；出發後換看別人，原本在爬的照樣爬完
  const start = (players: number[]) =>
    setStarted((s) => [...s, ...players.filter((p) => !s.includes(p))]);
  const pick = (player: number) => {
    if (!ready) return;
    setFocus(player);
    start([player]);
  };
  const step = (delta: number) =>
    setFocus((f) =>
      f === null
        ? delta > 0
          ? 0
          : players - 1
        : (f + delta + players) % players,
    );

  useEffect(() => {
    if (!round || open || listed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // 開始後彈珠自己一顆一顆滾進排隊的管子
  useEffect(() => {
    if (!three || !entered || open || !round || loaded >= players) return;
    const timer = window.setTimeout(
      () => {
        setLoaded((l) => Math.min(players, l + 1));
        if (sound) ui.play("press", { volume: 0.5 });
      },
      loaded === 0 ? 400 : Math.min(320, 4500 / players),
    );
    return () => window.clearTimeout(timer);
  }, [three, entered, open, round, loaded, players, sound]);

  const view = useMemo<LadderView | undefined>(
    () => (round ? { ladder: round.ladder, labels: round.labels.map((label, end) => (!hideResults || revealed.some((p) => ends[p] === end) ? label : null)), loaded, started, done: revealed, focus } : undefined),
    [round, ends, hideResults, loaded, started, revealed, focus],
  );
  const pull = useMotionValue(0);
  const [lever, setLever] = useState<HTMLButtonElement | null>(null);

  const focused = focus !== null && revealed.includes(focus) ? focus : null;
  const running = started.some((p) => !revealed.includes(p));
  const turn = !three || finished ? null : running ? (focus !== null && !revealed.includes(focus) ? focus : null) : next;

  // 輪到新的人：先出場亮名字，收掉後才能發射；連按搶先出發的就不出場了
  const loadedAll = players > 0 && loaded === players;
  useEffect(() => {
    if (!loadedAll || open || listed || running || turn === null || turn === -1 || heralded.current.has(turn)) return;
    heralded.current.add(turn);
    setHerald(turn);
    if (sound) ui.play("progress-step");
  }, [loadedAll, open, listed, running, turn, sound]);
  useEffect(() => {
    if (herald === null) return;
    const timer = window.setTimeout(() => setHerald(null), HERALD_MS);
    return () => window.clearTimeout(timer);
  }, [herald]);

  const actions = (
    <TooltipProvider delayDuration={350} skipDelayDuration={600}>
      <Tip label="重畫格子">
        <RefreshCWIcon
          className={ACTION_BTN}
          size={20}
          aria-label="重畫格子"
          onClick={redraw}
        />
      </Tip>
      <SettingsButton onClick={show} />
      <SoundToggleButton on={sound} onToggle={setSound} />
      <Tip label="全螢幕">
        <FullscreenButton targetId={GAME_STAGE_ID} className={ACTION_BTN} />
      </Tip>
    </TooltipProvider>
  );

  return (
    <PageTemplate
      page={pageInfo}
      actions={actions}
      setup={{
        open: hydrated && open,
        started: entered,
        panel: <SetupPanel {...panel} />,
        onClose: resume,
      }}
    >
      {hydrated && (
        <DrawStage
          view="ladder"
          started={entered}
          ladder={entered ? view : undefined}
          pull={pull}
          lever={lever}
          frame={entered ? PLAY_FRAME : SETUP_FRAME}
          onLand={(player) => onTraced([player])}
          onFail={() => setFailed(true)}
        >
          {() =>
            entered &&
            round && (
              <>
                {three && <Lever ref={setLever} pull={pull} onLaunch={next === -1 || !ready ? undefined : () => pick(next)} />}
                <div
                  className={cn(
                    "absolute inset-0 flex flex-col items-center",
                    three
                      ? "pointer-events-none px-4 md:pt-20 md:pr-32 [#game-stage:fullscreen_&]:pt-2"
                      : "justify-end overflow-x-hidden overflow-y-auto pr-28 pb-4 pl-4 md:px-32 md:pt-20 [#game-stage:fullscreen_&]:pt-2",
                  )}
                >
                  {/* 輪到誰、看誰的路線只唸給螢幕閱讀器，畫面上不放字 */}
                  <div className="sr-only" aria-live="polite">
                    {focused !== null && (
                      <p data-testid="ladder-result">
                        {round.names[focused]} → {resultOf(focused)}
                      </p>
                    )}
                    {turn !== null && turn !== -1 && <p data-testid="ladder-turn">{round.names[turn]}</p>}
                  </div>
                  {!three && (
                  <LadderBoard
                    ladder={round.ladder}
                    names={round.names}
                    labels={round.labels}
                    revealed={revealed}
                    focus={focus}
                    started={started}
                    hideResults={hideResults}
                    onPick={pick}
                    onTraced={onTraced}
                  />
                  )}
                </div>
                <div className="absolute right-6 bottom-6 z-10 flex flex-col items-center gap-3">
                  <Button
                    variant="outline"
                    className={ROUND_BTN}
                    disabled={next === -1 || !ready}
                    onClick={() => {
                      setFocus(null);
                      round.names.forEach((_, i) => heralded.current.add(i));
                      start(round.names.map((_, i) => i));
                    }}
                  >
                    同時進行
                  </Button>
                  <Button
                    onClick={() => (finished ? setListed(true) : pick(next))}
                    disabled={!finished && (next === -1 || !ready)}
                    className="mt-2 size-24 rounded-full p-0 text-lg font-bold transition-transform duration-press ease-out active:scale-[0.97]"
                  >
                    {finished ? "看結果" : "爬下一位"}
                  </Button>
                </div>
                {three && !open && (
                  <Contestant player={herald} order={(herald ?? 0) + 1} name={herald === null ? "" : round.names[herald]} />
                )}
                {listed && !open && (
                  <ResultList
                    rows={round.names.map((name, i) => ({ name, result: resultOf(i) }))}
                    onRow={(last) => sound && ui.play(last ? "reward" : "progress-step")}
                    onPick={(player) => {
                      setFocus(player);
                      setListed(false);
                    }}
                    onClose={() => setListed(false)}
                  />
                )}
              </>
            )
          }
        </DrawStage>
      )}
    </PageTemplate>
  );
}
