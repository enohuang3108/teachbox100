"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { Button } from "@/components/atoms/shadcn/button";
import { Countdown } from "@/components/monopoly/Countdown";
import {
  FeedbackOverlay,
  type AnswerFeedback,
} from "@/components/ultimate-password/FeedbackOverlay";
import { PasswordStage, type SceneProps, type StoneBoard } from "@/components/ultimate-password/PasswordStage";
import { useDemoBoard } from "@/components/ultimate-password/demo";
import { SetupPanel } from "@/components/ultimate-password/SetupPanel";
import { TimeUpExplosion } from "@/components/ultimate-password/TimeUpExplosion";
import { AnswerReview } from "@/components/organisms/AnswerReview";
import { WinCelebration } from "@/components/ultimate-password/WinCelebration";
import { usePause } from "@/components/molecules/PlayBar";
import { SIDE_BORDER, SIDE_COLOR, TeamMessage, TeamQuestion, TeamQuestionCard } from "@/components/organisms/TeamQuestionCard";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { useInsets, useLaneInset } from "@/lib/hooks/useInsets";
import { loadSounds, useSound } from "@/lib/hooks/useSound";
import {
  drawQuestion,
  resolveRoundGuess,
  startRound,
} from "@/lib/ultimate-password/game";
import { ULTIMATE_PASSWORD_QUESTIONS } from "@/lib/ultimate-password/questions";
import { useUltimatePasswordProgress, useUltimatePasswordStore } from "@/lib/ultimate-password/store";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { activeQuestions, useSelectedBank } from "@/lib/questions/library";
import { useOptionReading, useQuestionReading } from "@/lib/questions/reading";
import { REPLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { clearReview, logAnswer } from "@/lib/questions/review";
import { filledText } from "@/lib/questions/blank";
import { optionsOf, playableOf } from "@/lib/territory/rules";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";

const CORRECT_FEEDBACK_MS = 1000;
const WRONG_FEEDBACK_MS = 1200;
/** 舊存檔沒有 stones；固定同一個空陣列，石台才不會每次重畫都重擺 */
const NO_STONES: number[] = [];

const pageInfo: PageWithKey = { ...pages["ultimate-password"], key: "ultimate-password" };

/**
 * 終極密碼的頁面。Scene 是 3D 石台：three.js 版或自己的引擎，由路由傳進來，兩邊的程式才不會互相打包進去；
 * canvas 是自己引擎的畫布，在伺服器 HTML 就有，所以跟 Scene 分開傳。
 */
export function UltimatePasswordGame({ Scene, canvas }: { Scene: ComponentType<SceneProps>; canvas?: (started: boolean) => ReactNode }) {
  // persist 要等 client 才有資料；SEO 區塊在 PageTemplate 裡照常 SSR，只擋遊戲本體
  const [hydrated, setHydrated] = useState(false);
  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
  const pause = usePause();
  const frozen = setupOpen || pause.frozen;
  useEffect(() => {
    setHydrated(true);
    // 重新整理時這一局還在，直接回到遊戲，不經過設定頁
    if (useUltimatePasswordProgress.getState().round) {
      setStarted(true);
      setSetupOpen(false);
    }
  }, []);

  const { bankId, cap, ordered, sound, setSound, low, high, minutes } = useUltimatePasswordStore();
  // 設定卡改的是 store；roundSetup 是這一局開始時的設定，不一樣就要重新開始。音效不放進來
  const draft = { bankId, cap, ordered, low, high, minutes };
  const [roundSetup, setRoundSetup] = useState(draft);
  const saved = useSelectedBank(bankId);
  const bank = useMemo(() => (saved ? activeQuestions(saved) : ULTIMATE_PASSWORD_QUESTIONS), [saved]);
  const roundBank = useUltimatePasswordProgress((state) => state.bank) ?? bank;
  const sameBank = useMemo(() => bank === roundBank || JSON.stringify(bank) === JSON.stringify(roundBank), [bank, roundBank]);
  const changed = !sameBank || JSON.stringify(draft) !== JSON.stringify(roundSetup);
  useSharedSetup("ultimate-password", (setup, bankId) => {
    useUltimatePasswordStore.setState({
      bankId,
      cap: setup.cap,
      low: setup.low,
      high: setup.high,
      minutes: setup.minutes,
      ordered: setup.ordered ?? false,
    });
    setSetupOpen(true);
  }, {
    losing: () => {
      const { round, answerNumber, timeUp } = useUltimatePasswordProgress.getState();
      return round && answerNumber === null && !timeUp ? "玩到一半的進度" : null;
    },
    leave: () => exit(),
  });

  const sfx = useSound();
  useEffect(() => {
    if (sound && started) loadSounds("password-put", "password-boom");
  }, [sound, started]);
  const playCorrectSound = () => sound && sfx.playCorrectSound();
  const playWrongSound = () => sound && sfx.playWrongSound();
  const { question, round, answerAccepted, numberGuess, stones = NO_STONES, answerNumber, timeUp } =
    useUltimatePasswordProgress();
  const patch = useUltimatePasswordProgress.setState;
  const setNumberGuess = (numberGuess: number) => patch({ numberGuess });
  const [selectedAnswer, setSelectedAnswer] = useState("");
  // 換一題就先唸題目，唸完才開放作答；設定或離開確認蓋在上面時先停，關掉再唸
  const reading = useQuestionReading(
    answerAccepted ? null : question,
    question?.text ?? "",
    sound && !frozen,
  );
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  // 回饋特效出現就收掉喇叭：凸出鈕角的部分在特效範圍外，會露出來
  const speakOption = useOptionReading(
    answerAccepted || feedback ? null : question,
    sound && !frozen,
  );
  const finishFeedback = useRef<(() => void) | null>(null);
  const [pausedAt, setPausedAt] = useState<number | null>(null);

  useEffect(() => {
    if (!feedback || frozen) return;
    const timer = setTimeout(() => {
      finishFeedback.current?.();
      finishFeedback.current = null;
      setFeedback(null);
    }, feedback.duration);
    return () => clearTimeout(timer);
  }, [feedback, frozen]);

  useEffect(() => {
    if (frozen) {
      setPausedAt((previous) => previous ?? Date.now());
    } else if (pausedAt !== null) {
      const elapsed = Date.now() - pausedAt;
      patch(({ round }) => round?.endsAt ? { round: { ...round, endsAt: round.endsAt + elapsed } } : {});
      setPausedAt(null);
    }
  }, [frozen, pausedAt, patch]);

  const bounds = round?.bounds ?? { low, high };
  const range = round?.range ?? bounds;
  const [frame, insets] = useInsets();
  const [lane, laneInset] = useLaneInset();
  const playable = useMemo(() => playableOf(roundBank, cap), [roundBank, cap]);

  const clearFeedback = () => {
    finishFeedback.current = null;
    setFeedback(null);
  };

  /** 重新開始沿用這一局的題目；按開始才換成設定卡上那一份 */
  const resetGame = (bank = roundBank) => {
    clearReview("ultimate-password");
    clearFeedback();
    setPausedAt(null);
    patch({
      ...drawQuestion(playableOf(bank, cap), null, Math.random, ordered),
      bank,
      round: startRound({ bounds: { low, high }, minutes }),
      answerAccepted: false,
      numberGuess: null,
      stones: [],
      answerNumber: null,
      timeUp: false,
    });
    setSelectedAnswer("");
    setMessage("");
  };

  // 爆炸的音效交給 TimeUpExplosion
  const explode = () => {
    clearFeedback();
    patch({ timeUp: true });
  };

  function showFeedback(nextFeedback: AnswerFeedback, onFinish: () => void) {
    finishFeedback.current = onFinish;
    setFeedback(nextFeedback);
  }

  function submit(value: number, pointerActivated: boolean) {
    if (feedback) return;
    if (!question || !round) {
      setMessage(`請猜 ${range.low} 到 ${range.high} 之間的整數。`);
      return;
    }
    const result = resolveRoundGuess(value, round);
    if (!result.valid) {
      setMessage(`請猜 ${range.low} 到 ${range.high} 之間的整數。`);
      return;
    }
    // 檔案從按下開始算，0.32 秒石頭落到洞底才出聲
    if (sound) sfx.playFile("password-put");
    if (result.correct) {
      // 音效交給破解動畫：搖晃的滴答、炸開的開鎖聲
      patch({ answerNumber: round.secret });
      setMessage("");
      return;
    }
    playWrongSound();
    const next = result.round.range;
    showFeedback(
      {
        kind: "wrong",
        title: "沒猜中",
        detail: `密碼在 ${next.low} 到 ${next.high} 之間`,
        animated: pointerActivated,
        duration: WRONG_FEEDBACK_MS,
      },
      () => {
        patch({
          round: result.round,
          numberGuess: null,
          stones: [...(useUltimatePasswordProgress.getState().stones ?? []), value],
          answerAccepted: false,
          ...drawQuestion(playable, useUltimatePasswordProgress.getState().questionDeck, Math.random, ordered),
        });
        setSelectedAnswer("");
        setMessage("");
      },
    );
  }

  function checkQuestionAnswer(value: string, pointerActivated: boolean) {
    if (!question || selectedAnswer) return;
    setSelectedAnswer(value);
    logAnswer("ultimate-password", question, { choice: value, correct: value === question.answer });
    if (value === question.answer) {
      playCorrectSound();
      setMessage("");
      showFeedback(
        {
          kind: "correct",
          title: "答對了！",
          detail: `正確答案：${question.type === "blank" ? filledText(question) : question.answer}`,
          animated: pointerActivated,
          duration: CORRECT_FEEDBACK_MS,
        },
        () => patch({ answerAccepted: true }),
      );
      return;
    }
    playWrongSound();
    showFeedback(
      {
        kind: "wrong",
        title: "答錯了",
        detail: `正確答案：${question.type === "blank" ? filledText(question) : question.answer}`,
        animated: pointerActivated,
        duration: WRONG_FEEDBACK_MS,
      },
      () => {
        setSelectedAnswer("");
        patch(drawQuestion(playable, useUltimatePasswordProgress.getState().questionDeck, Math.random, ordered));
        setMessage("");
      },
    );
  }

  const begin = () => {
    resetGame(bank);
    setRoundSetup(draft);
    setSetupOpen(false);
    setStarted(true);
  };
  /** 回到剛才那一局；設定改回這一局用的 */
  const resume = () => {
    useUltimatePasswordStore.setState(roundSetup);
    setSetupOpen(false);
  };
  const exit = () => {
    clearFeedback();
    patch(useUltimatePasswordProgress.getInitialState());
    setSelectedAnswer("");
    setMessage("");
    setStarted(false);
    setSetupOpen(true);
  };
  const over = answerNumber !== null || timeUp;
  const demo = useDemoBoard(low, high, hydrated && !started);
  // 範圍外的洞也能放，只限設定的範圍；還沒選就是 null，石台上不浮石頭
  const guess = numberGuess === null ? null : Math.min(bounds.high, Math.max(bounds.low, numberGuess));
  const picking = answerAccepted && question !== null && !feedback && !over;
  const board = useMemo<StoneBoard>(() => ({
    low: bounds.low,
    high: bounds.high,
    rangeLow: range.low,
    rangeHigh: range.high,
    guess,
    picking,
    stones,
    solved: answerNumber,
    lost: timeUp && round ? round.secret : null,
  }), [bounds.low, bounds.high, range.low, range.high, guess, picking, stones, answerNumber, timeUp, round]);
  const panel = !started || over ? (
    <SetupPanel
      playing={started}
      startLabel="開始遊戲"
      onStart={begin}
      cancel={started ? { label: "回到結果", onClick: resume } : undefined}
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
    <SetupPanel playing startLabel="繼續遊戲" onStart={resume} note="遊戲暫停中" />
  );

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
            phoneRow: true,
            sound,
            onSound: setSound,
            onSettings: () => setSetupOpen(true),
            onRestart: () => resetGame(),
            onExit: exit,
            // 整局倒數放在離開鈕右邊；暫停時先收掉，恢復後照順延的截止時間重掛
            status: round?.endsAt && !over && !frozen && pausedAt === null
              ? <Countdown endsAt={round.endsAt} onExpire={explode} />
              : undefined,
          },
        }}
      >
        {canvas?.(started)}
        {hydrated && (
          // 石台鋪滿螢幕、圓鈕浮在上面；手機的設定頁只有設定卡
          <div className={cn("@container relative flex w-full flex-col overflow-hidden md:h-svh md:min-h-[32rem]", !started && "max-md:hidden")}>
            <section aria-label="石台" className="relative h-[min(34rem,62svh)] shrink-0 md:absolute md:inset-0 md:h-auto">
              <PasswordStage
                Scene={Scene}
                view={started ? "game" : "tour"}
                board={started ? board : demo}
                insets={insets}
                onPick={setNumberGuess}
                onConfirm={() => guess !== null && submit(guess, true)}
              />
              {/* 鏡頭照這一塊框洞：設定頁讓出頂列與設定卡，遊玩時讓出狀態列與題目框 */}
              <div
                ref={frame}
                className={cn(
                  "pointer-events-none absolute inset-0",
                  started
                    ? cn("top-[calc(env(safe-area-inset-top)+5rem)] md:inset-x-16 md:top-6", answerNumber !== null && "bottom-[13rem] md:bottom-[30%]")
                    : "md:top-20 md:right-[calc(var(--setup-w)+0.75rem)] md:bottom-44 [#game-stage:fullscreen_&]:top-0",
                )}
                style={started && laneInset && !over ? { bottom: laneInset } : undefined}
              />
              {feedback && <FeedbackOverlay feedback={feedback} />}
            </section>

            {started && timeUp && round ? (
              <div className="password-win-enter pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-8 p-4">
                <output className="sr-only">時間到，爆炸了！正確密碼是 {round.secret}</output>
                <TimeUpExplosion secret={round.secret} sound={sound} />
                <div className="pointer-events-auto flex flex-wrap justify-center gap-3">
                  <Button size="lg" className={REPLAY_BTN} onClick={() => resetGame()}>
                    再玩一局
                  </Button>
                  <AnswerReview unit="ultimate-password" />
                </div>
              </div>
            ) : started && answerNumber !== null ? (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex flex-col items-center p-4 pb-[max(2rem,6svh)]">
                <output className="sr-only">破解成功！正確密碼是 {answerNumber}</output>
                <WinCelebration sound={sound}>
                  <div className="pointer-events-auto flex flex-wrap justify-center gap-3">
                    <Button size="lg" className={REPLAY_BTN} onClick={() => resetGame()}>
                      再玩一局
                    </Button>
                    <AnswerReview unit="ultimate-password" />
                  </div>
                </WinCelebration>
              </div>
            ) : started && (
              <div
                ref={lane}
                inert={feedback !== null || frozen}
                className="relative flex flex-col items-center gap-2 p-3 md:absolute md:inset-x-0 md:bottom-0 md:p-[1.4cqw]"
              >
                {message && <p aria-live="polite" className="text-body rounded-full bg-card px-4 font-bold text-foreground">{message}</p>}
                <TeamQuestionCard
                  side="blue"
                  name="全班"
                  hideName
                  // 跟領地戰的「3 分題」同一個位置與樣式：題目框上緣最右邊
                  aside={
                    <span className={cn("bg-card rounded-full border-[clamp(2px,0.3cqw,5px)] px-[0.9cqw] py-[0.25cqw] text-[clamp(0.85rem,1.3cqw,1.5rem)] font-bold tabular-nums max-md:px-2.5", SIDE_BORDER.blue, SIDE_COLOR.blue)}>
                      目前密碼範圍：{range.low} 到 {range.high}
                    </span>
                  }
                  className={cn("w-full max-w-4xl text-left shadow-md", reading && "[&_button]:opacity-50")}
                >
                  {!question ? (
                    <TeamMessage title="目前題庫沒有符合難度的題目" body="請調整設定。" />
                  ) : answerAccepted ? (
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                      <output className="text-body-lg flex flex-wrap items-center gap-x-4 gap-y-1 font-bold text-success-ink">
                        <span>✓ 答對了，來猜密碼！</span>
                        <span className="text-ink-soft">{guess === null ? "點一個洞，石頭會浮在上面" : "再點一次，或按右邊放進去"}</span>
                      </output>
                      {guess !== null && (
                        <Button size="lg" className="min-h-12 rounded-full px-6 text-lg font-bold" onClick={(event) => submit(guess, event.detail !== 0)}>
                          放進 {guess} 號洞
                        </Button>
                      )}
                    </div>
                  ) : (
                    <TeamQuestion
                      side="blue"
                      name=""
                      heading="h2"
                      question={question}
                      options={optionsOf(question)}
                      disabled={!!selectedAnswer || reading}
                      feedback={null}
                      message=""
                      speak={speakOption}
                      onAnswer={checkQuestionAnswer}
                    />
                  )}
                </TeamQuestionCard>
              </div>
            )}
          </div>
        )}
      </PageTemplate>
  );
}
