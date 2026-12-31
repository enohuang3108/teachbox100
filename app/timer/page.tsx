"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { Button } from "@/components/atoms/shadcn/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/atoms/shadcn/popover";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { StageFixed } from "@/components/templates/StageFixed";
import { ExamMode } from "@/components/timer/ExamMode";
import { SetupPanel } from "@/components/timer/SetupPanel";
import { TimerDial } from "@/components/timer/TimerDial";
import { TimerPreview } from "@/components/timer/TimerPreview";
import { useTimer } from "@/components/timer/useTimer";
import { loadSounds } from "@/lib/hooks/useSound";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import type { TimerMode } from "@/lib/timer/share";
import { useTimerStore } from "@/lib/timer/store";
import { formatTime, PRESETS } from "@/lib/timer/timer";
import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

const pageInfo: PageWithKey = { ...pages.timer, key: "timer" };

/** 錶面（考試時間連同科目清單）從預覽的位置滑到使用畫面的位置，看得出是同一個東西 */
function glide(change: () => void) {
  const find = () => document.querySelector("#game-stage :is([data-exam-layout], [role=timer])");
  const from = find()?.getBoundingClientRect();
  flushSync(change);
  const view = find();
  if (!from?.width || !view || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const to = view.getBoundingClientRect();
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  view.animate(
    { transform: [`translate(${x}px, ${y}px) scale(${from.width / to.width})`, "none"] },
    { duration: 500, easing: "cubic-bezier(0.77, 0, 0.175, 1)" },
  );
}

export default function TimerPage() {
  // persist 要等 client 才有資料；頂列「?」裡的說明照常 SSR
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  /** 開始時用的模式與長度；還沒開始是 null。設定卡改的是 store，兩邊不一樣才需要重新開始 */
  const [round, setRound] = useState<{ mode: TimerMode; seconds: number } | null>(null);
  const [settings, setSettings] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const { mode, seconds, date, slots, warnMin, sound, setSound } =
    useTimerStore();
  const exam = mode === "exam";
  const started = round !== null;
  const open = hydrated && (!started || settings);
  const changed = started && (mode !== round.mode || (!exam && seconds !== round.seconds));
  const timer = useTimer(sound);
  useSharedSetup("timer", (setup) => {
    useTimerStore.setState(setup);
    setSettings(true);
  });

  const start = () => {
    if (sound) loadSounds("timer-ring");
    // 換成考試時間就不再倒數，考到一半才不會響上一個計時的鈴
    if (exam) timer.reset();
    else timer.begin(seconds);
    setRound({ mode, seconds });
    setSettings(false);
  };

  /** 關掉設定、照原本的繼續 */
  const keep = () => {
    if (changed) useTimerStore.setState(round);
    setSettings(false);
  };

  const pickSeconds = (sec: number) => {
    timer.setSeconds(sec);
    useTimerStore.getState().setSeconds(sec);
    setRound({ mode, seconds: sec });
  };

  return (
    <PageTemplate
      page={pageInfo}
      setup={{
        open,
        started,
        plain: true,
        play: {
          phoneRow: true,
          onSettings: () => setSettings(true),
          sound,
          onSound: setSound,
          onExit: () => {
            timer.reset();
            setRound(null);
            setSettings(false);
          },
          leave: exam
            ? { title: "要離開考試時間嗎？", description: "科目和時間都會留著，下次按開始接著用。", cancel: "繼續" }
            : { title: "要離開計時器嗎？", description: "倒數會停下來，回到設定頁。", cancel: "繼續計時" },
        },
        onClose: keep,
        panel: (
          <SetupPanel
            startLabel={!started ? "開始" : !changed ? "繼續" : exam ? "開始" : "重新開始"}
            onStart={!started ? () => glide(start) : changed ? start : keep}
            cancel={changed ? { label: "不改了，繼續", onClick: keep } : undefined}
          />
        ),
      }}
    >
      {hydrated && !started && (
        <TimerPreview mode={mode} seconds={seconds} date={date} slots={slots} warnMin={warnMin} />
      )}
      {started && (
        <div
          className={`flex flex-col items-center gap-8 ${exam ? "" : "pr-28 sm:px-28"}`}
        >
          {exam ? (
            <ExamMode
              date={date}
              slots={slots}
              warnMin={warnMin}
              soundOn={sound}
            />
          ) : (
            <>
              <TimerDial
                remaining={timer.remaining}
                total={timer.total}
                done={timer.done}
              />

              {/* 操作鈕固定在螢幕右下角直排，最常按的開始鈕最大、放最下面 */}
              <StageFixed>
                <div inert={open} className="fixed right-6 bottom-6 z-(--z-sticky) flex flex-col items-center gap-3">
                  {/* 預設時間收進選單：圓鈕顯示目前設定的長度，點開往左彈出清單 */}
                  <Popover open={presetsOpen} onOpenChange={setPresetsOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        aria-label="預設時間"
                        className="size-16 flex-col gap-0 rounded-full p-0 transition-transform duration-press ease-out active:scale-[0.97]"
                      >
                        <span className="text-[10px] font-semibold text-muted-foreground">
                          時間
                        </span>
                        <span className="text-sm font-bold tabular-nums">
                          {formatTime(timer.total)}
                        </span>
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent
                      side="left"
                      sideOffset={12}
                      className="w-auto rounded-2xl p-1.5"
                    >
                      <ul
                        role="menu"
                        aria-label="預設時間"
                        className="flex flex-col"
                      >
                        {PRESETS.map((sec) => {
                          const active =
                            timer.total === sec && !timer.running;
                          return (
                            <li key={sec}>
                              <button
                                type="button"
                                role="menuitemradio"
                                aria-checked={active}
                                onClick={() => {
                                  pickSeconds(sec);
                                  setPresetsOpen(false);
                                }}
                                className={`flex w-28 items-center justify-between rounded-xl px-3 py-2 text-base font-semibold tabular-nums transition-colors duration-hover ${
                                  active
                                    ? "bg-secondary text-ink"
                                    : "text-ink-soft hover:bg-muted hover:text-ink"
                                }`}
                              >
                                {formatTime(sec)}
                                {active && (
                                  <Check className="size-4" aria-hidden />
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </PopoverContent>
                  </Popover>
                  <Button
                    variant="outline"
                    onClick={() => timer.bump(60)}
                    className="size-16 rounded-full p-0 text-sm font-bold transition-transform duration-press ease-out active:scale-[0.97]"
                  >
                    +1 分
                  </Button>
                  <Button
                    variant="outline"
                    onClick={timer.reset}
                    className="size-16 rounded-full p-0 text-sm font-bold transition-transform duration-press ease-out active:scale-[0.97]"
                  >
                    重設
                  </Button>
                  <Button
                    // 響完鈴時 remaining 已經是 0，按下去要先回到設定的長度，不然沒得開始
                    onClick={
                      timer.running
                        ? timer.pause
                        : timer.done
                          ? timer.reset
                          : timer.start
                    }
                    disabled={!timer.done && timer.remaining <= 0}
                    // 計時中變紅：按下去是「停」，顏色跟開始區分開
                    className={`mt-2 size-24 rounded-full p-0 text-xl font-bold transition-[transform,background-color] duration-press ease-out active:scale-[0.97] ${
                      timer.running
                        ? "bg-danger text-paper hover:bg-danger/90"
                        : ""
                    }`}
                  >
                    {timer.running ? "暫停" : timer.done ? "再一次" : "開始"}
                  </Button>
                </div>
              </StageFixed>
            </>
          )}
        </div>
      )}
    </PageTemplate>
  );
}
