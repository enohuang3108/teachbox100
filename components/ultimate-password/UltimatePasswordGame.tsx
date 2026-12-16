"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { TickSlider } from "@/components/atoms/TickSlider";
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { Button } from "@/components/atoms/shadcn/button";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { Countdown } from "@/components/monopoly/Countdown";
import {
  FeedbackOverlay,
  type AnswerFeedback,
} from "@/components/ultimate-password/FeedbackOverlay";
import { PasswordScene, RangeRuler } from "@/components/ultimate-password/PasswordScene";
import { SetupPanel } from "@/components/ultimate-password/SetupPanel";
import { TimeUpExplosion } from "@/components/ultimate-password/TimeUpExplosion";
import { WinCelebration } from "@/components/ultimate-password/WinCelebration";
import { ACTION_BTN, Tip } from "@/components/templates/GamePageTemplate";
import {
  GAME_STAGE_ID,
  PageTemplate,
} from "@/components/templates/PageTemplate";
import { useSound } from "@/lib/hooks/useSound";
import {
  drawQuestion,
  resolveRoundGuess,
  rulerStep,
  startRound,
} from "@/lib/ultimate-password/game";
import { ULTIMATE_PASSWORD_QUESTIONS } from "@/lib/ultimate-password/questions";
import { useUltimatePasswordProgress, useUltimatePasswordStore } from "@/lib/ultimate-password/store";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { activeQuestions, receiveSharedBank, useSelectedBank } from "@/lib/questions/library";
import { useOptionReading, useQuestionReading } from "@/lib/questions/speech";
import { SpokenOption } from "@/components/organisms/SpokenOption";
import { ANSWER_CONTENT, ANSWER_GRID, answerTextClass, REPLAY_BTN } from "@/lib/ui-classes";
import { cn } from "@/lib/utils";
import { playableOf } from "@/lib/territory/rules";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

const CORRECT_FEEDBACK_MS = 1000;
const WRONG_FEEDBACK_MS = 1200;

const pageInfo: PageWithKey = { ...pages["ultimate-password"], key: "ultimate-password" };

export function UltimatePasswordGame() {
  // persist 要等 client 才有資料；SEO 區塊在 PageTemplate 裡照常 SSR，只擋遊戲本體
  const [hydrated, setHydrated] = useState(false);
  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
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
  const changed = JSON.stringify(draft) !== JSON.stringify(roundSetup);
  const saved = useSelectedBank(bankId);
  useSharedSetup("ultimate-password", (setup) => {
    useUltimatePasswordStore.setState({
      bankId: receiveSharedBank(setup.bank, setup.title),
      cap: setup.cap,
      low: setup.low,
      high: setup.high,
      minutes: setup.minutes,
      ordered: setup.ordered ?? false,
    });
    setSetupOpen(true);
  });

  const sfx = useSound();
  const playCorrectSound = () => sound && sfx.playCorrectSound();
  const playWrongSound = () => sound && sfx.playWrongSound();
  const { question, round, answerAccepted, numberGuess, answerNumber, timeUp } =
    useUltimatePasswordProgress();
  const patch = useUltimatePasswordProgress.setState;
  const setNumberGuess = (numberGuess: number) => patch({ numberGuess });
  const [selectedAnswer, setSelectedAnswer] = useState("");
  // 換一題就先唸題目，唸完才開放作答；設定或離開確認蓋在上面時先停，關掉再唸
  const reading = useQuestionReading(
    answerAccepted ? null : question,
    question?.text ?? "",
    sound && !setupOpen,
  );
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  // 回饋特效出現就收掉喇叭：凸出鈕角的部分在特效範圍外，會露出來
  const speakOption = useOptionReading(
    answerAccepted || feedback ? null : question,
    sound && !setupOpen,
  );
  const answerTransitionTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  useEffect(
    () => () => {
      if (answerTransitionTimer.current)
        clearTimeout(answerTransitionTimer.current);
    },
    [],
  );

  const bounds = round?.bounds ?? { low, high };
  const range = round?.range ?? bounds;
  const tick = rulerStep(bounds);
  const playable = useMemo(
    () => playableOf(saved ? activeQuestions(saved) : ULTIMATE_PASSWORD_QUESTIONS, cap),
    [saved, cap],
  );

  const clearFeedback = () => {
    if (answerTransitionTimer.current)
      clearTimeout(answerTransitionTimer.current);
    answerTransitionTimer.current = null;
    setFeedback(null);
  };

  const resetGame = () => {
    clearFeedback();
    patch({
      ...drawQuestion(playable, null, Math.random, ordered),
      round: startRound({ bounds: { low, high }, minutes }),
      answerAccepted: false,
      numberGuess: Math.floor((low + high) / 2),
      answerNumber: null,
      timeUp: false,
    });
    setSelectedAnswer("");
    setMessage("");
  };

  // 爆炸的滴答與音效交給 TimeUpExplosion
  const explode = () => {
    clearFeedback();
    patch({ timeUp: true });
  };

  function showFeedback(nextFeedback: AnswerFeedback, onFinish: () => void) {
    setFeedback(nextFeedback);
    answerTransitionTimer.current = setTimeout(() => {
      onFinish();
      setFeedback(null);
      answerTransitionTimer.current = null;
    }, nextFeedback.duration);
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
    if (value === question.answer) {
      playCorrectSound();
      setMessage("");
      showFeedback(
        {
          kind: "correct",
          title: "答對了！",
          detail: `正確答案：${question.answer}`,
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
        detail: `正確答案：${question.answer}`,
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
    resetGame();
    setRoundSetup(draft);
    setSetupOpen(false);
    setStarted(true);
  };
  // 遊戲中開設定就停錶：倒數先不畫（不會在後面爆炸），回來時把結束時間往後推
  const pausedAt = useRef<number | null>(null);
  const openSettings = () => {
    pausedAt.current = Date.now();
    setSetupOpen(true);
  };
  /** 回到剛才那一局；設定改回這一局用的 */
  const resume = () => {
    useUltimatePasswordStore.setState(roundSetup);
    const paused = pausedAt.current;
    pausedAt.current = null;
    if (paused && round?.endsAt) patch({ round: { ...round, endsAt: round.endsAt + Date.now() - paused } });
    setSetupOpen(false);
  };
  const over = answerNumber !== null || timeUp;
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

  const actions = (
    <TooltipProvider delayDuration={350} skipDelayDuration={600}>
      <Tip label="重新出題">
        <RefreshCWIcon
          className={ACTION_BTN}
          size={20}
          aria-label="重新出題"
          onClick={resetGame}
        />
      </Tip>
      <SettingsButton onClick={openSettings} />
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
        setup={{ open: hydrated && setupOpen, started, panel, onClose: resume }}
      >
        {hydrated && (
          // 舞台鋪滿螢幕、頂列浮在上面；手機的設定頁只有設定卡
          <div
            className={cn(
              "bg-paper relative h-[calc(100svh-5rem)] w-full overflow-y-auto md:h-svh md:min-h-[32rem] [#game-stage:fullscreen_&]:h-dvh",
              !started && "max-md:hidden",
            )}
          >
          {!started ? (
            <div className="absolute inset-0 grid place-items-center p-6 md:top-20 md:right-[calc(var(--setup-w)+2rem)] md:bottom-44">
              <PasswordScene low={low} high={high} minutes={minutes} />
            </div>
          ) : (
          <section className="relative isolate mx-auto flex min-h-full w-full max-w-5xl flex-col items-center gap-8 px-4 pt-6 pb-6 text-center md:px-8 md:pt-24 [#game-stage:fullscreen_&]:pt-6">
            {feedback && <FeedbackOverlay feedback={feedback} />}
            {timeUp && round ? (
              <div className="password-win-enter relative my-auto flex w-full flex-col items-center py-8">
                <output className="sr-only">
                  時間到，爆炸了！正確密碼是 {round.secret}
                </output>
                <TimeUpExplosion secret={round.secret} sound={sound} />
                <Button
                  size="lg"
                  className={cn("relative mt-10", REPLAY_BTN)}
                  onClick={resetGame}
                >
                  再玩一局
                </Button>
              </div>
            ) : answerNumber !== null ? (
              <div className="password-win-enter relative my-auto flex w-full flex-col items-center py-8">
                <output className="sr-only">
                  破解成功！正確密碼是 {answerNumber}
                </output>
                <div aria-label={`數字答案 ${answerNumber}`} className="w-full">
                  <WinCelebration secret={answerNumber} sound={sound} />
                </div>
                <Button
                  size="lg"
                  className={cn("relative mt-10", REPLAY_BTN)}
                  onClick={resetGame}
                >
                  再玩一局
                </Button>
              </div>
            ) : (
              <div className="contents" inert={feedback !== null}>
                <div className="w-full space-y-4">
                  {question ? (
                    <div className="rounded-3xl border-2 border-ink/10 bg-card px-8 py-7 shadow-sm">
                      <h2 className="zhuyin-text text-hero text-foreground">
                        {question.text}
                      </h2>
                      {answerAccepted && (
                        <output className="password-answer-enter mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-2xl bg-success-soft px-5 py-3 text-success-ink">
                          <span className="text-body-lg font-bold">
                            ✓ 答對了，來猜密碼！
                          </span>
                          <span className="text-body-lg font-bold">
                            正確答案：{question.answer}
                          </span>
                        </output>
                      )}
                    </div>
                  ) : (
                    <p className="rounded-2xl bg-warning-soft px-5 py-4 text-warning-ink">
                      目前題庫沒有符合難度的題目，請調整設定。
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-4">
                    <p className="text-h2 font-semibold tabular-nums text-foreground">
                      目前密碼範圍：{range.low} 到 {range.high}
                    </p>
                    {round?.endsAt && !setupOpen && (
                      <Countdown
                        endsAt={round.endsAt}
                        onExpire={explode}
                        className="h-14 px-6 text-[clamp(1.5rem,3vw,2rem)]"
                      />
                    )}
                  </div>
                </div>

                <div className="flex w-full flex-1 flex-col items-center justify-end gap-6 pb-2">
                  <div className="my-auto w-full max-w-3xl px-2">
                    <RangeRuler bounds={bounds} range={range} />
                  </div>
                  {message && (
                    <p
                      aria-live="polite"
                      className="text-body-lg font-bold text-foreground"
                    >
                      {message}
                    </p>
                  )}
                  {!answerAccepted && question && (
                    <div
                      className={cn(ANSWER_GRID, "w-full grid-cols-2 gap-4", question.type === "choice" && "max-sm:grid-cols-1")}
                    >
                      {(question.type === "choice"
                        ? (question.options ?? [])
                        : ["是", "否"]
                      ).map((option) => (
                        // 按下後不改色不改字：結果交給中央的回饋卡講，按鈕只擋住重按
                        <SpokenOption key={option} option={option} speak={speakOption} disabled={reading} className="-top-3 -right-3 size-14">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={!!selectedAnswer || reading}
                          className={cn(
                            ANSWER_CONTENT,
                            "min-h-24 transition-[transform,opacity] duration-press ease-out active:scale-[0.97] disabled:opacity-100",
                            reading && "disabled:opacity-50",
                            answerTextClass(option),
                          )}
                          onClick={(event) =>
                            checkQuestionAnswer(option, event.detail !== 0)
                          }
                        >
                          {option}
                        </Button>
                        </SpokenOption>
                      ))}
                    </div>
                  )}
                  {answerAccepted && question && (
                    <div className="password-answer-enter w-full space-y-4">
                      <div className="flex items-center gap-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-16 text-3xl transition-transform duration-press ease-out active:scale-[0.97]"
                          aria-label="減少 1"
                          disabled={numberGuess <= bounds.low}
                          onClick={() =>
                            patch((s) => ({ numberGuess: Math.max(bounds.low, s.numberGuess - 1) }))
                          }
                        >
                          −
                        </Button>
                        <TickSlider
                          value={numberGuess}
                          onChange={setNumberGuess}
                          min={bounds.low}
                          max={bounds.high}
                          step={1}
                          tickEvery={tick}
                          majorEvery={tick * 4}
                          tickStart={bounds.low - (bounds.low % tick)}
                          label="選擇數字"
                          className="flex-1"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="size-16 text-3xl transition-transform duration-press ease-out active:scale-[0.97]"
                          aria-label="增加 1"
                          disabled={numberGuess >= bounds.high}
                          onClick={() =>
                            patch((s) => ({ numberGuess: Math.min(bounds.high, s.numberGuess + 1) }))
                          }
                        >
                          +
                        </Button>
                      </div>
                      <div className="pt-4">
                        <Button
                          type="button"
                          size="lg"
                          className="mx-auto h-16 w-1/2 rounded-xl !text-h2"
                          onClick={(event) =>
                            submit(numberGuess, event.detail !== 0)
                          }
                        >
                          確認密碼
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
          )}
          </div>
        )}
      </PageTemplate>
  );
}
