"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/atoms/shadcn/popover";
import { useSound } from "@/lib/hooks/useSound";
import { onBuzz, setOpen, useBuzzStore } from "@/lib/scoreboard/buzz";
import { DUEL_MAX, digits, leaders, teamColor } from "@/lib/scoreboard/rules";
import { STEPS, activeTeams, useScoreboardStore } from "@/lib/scoreboard/store";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

/**
 * 分數變動時輕輕彈一下。
 * 用 transition + 一個短暫的 scale 狀態，不用 keyframes：
 * 老師會連按，keyframes 每次都得從頭跑，transition 可以中途改目標值。
 */
function Score({ value }: { value: number }) {
  const [bumped, setBumped] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setBumped(true);
    const t = setTimeout(() => setBumped(false), 140);
    return () => clearTimeout(t);
  }, [value]);

  return (
    <span
      data-score-value
      className={`text-ink pointer-events-none block text-center leading-none font-black tabular-nums transition-transform duration-150 ease-out ${
        bumped ? "scale-110" : "scale-100"
      }`}
    >
      {/* 減號用數學的，才跟數字一樣粗、一樣高 */}
      {String(value).replace("-", "−")}
    </span>
  );
}

/**
 * 依組數與格線大小挑欄數。
 * 固定 minmax 的欄寬在 10 組時會排成 7 欄 × 2 列，卡片變成細長條；
 * 這裡改成試算每一種欄數，取「卡片最大且最接近目標長寬比」的那個。
 * 格線高度由 CSS 決定（flex:1），不隨欄數變，所以量測不會跟版面互相追著跑。
 */
const CARD_RATIO = 1.4; // 卡片理想的寬 / 高

function useFitColumns(count: number, ref: RefObject<HTMLElement | null>) {
  const [cols, setCols] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const measure = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      const gap = 12;
      let best = 1;
      let bestSize = 0;
      for (let c = 1; c <= count; c++) {
        const r = Math.ceil(count / c);
        const cw = (w - (c - 1) * gap) / c;
        const ch = (h - (r - 1) * gap) / r;
        // 卡片在目標比例下實際能長多大，取瓶頸那一邊
        const size = Math.min(cw / CARD_RATIO, ch);
        if (size > bestSize) {
          bestSize = size;
          best = c;
        }
      }
      setCols(best);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    document.addEventListener("fullscreenchange", measure);
    return () => {
      ro.disconnect();
      document.removeEventListener("fullscreenchange", measure);
    };
  }, [count, ref]);

  return cols;
}

/**
 * 開始／停止搶答鈕。跟「一次幾分」「扣分」排一起、放最靠角落：老師一題按一次，
 * 站在白板前伸手就按得到。沒開連線就不出現。
 *
 * 一顆鈕走完一輪：開始搶答 → 搶答中（按一下停） → 下一題（清順序再開放）。
 * 以前「停止 → 清除順序 → 再開始」要按三次，出十題就是三十次。
 */
function BuzzToggle() {
  const { code, enabled, open, order } = useBuzzStore();
  if (!enabled || !code) return null;

  const label = open ? "搶答中，按此停止" : order.length > 0 ? "下一題" : "開始搶答";

  return (
    // 跟扭蛋「繼續抽」、一番賞「旋轉」同一顆右下角主鈕：小字講是什麼、大字講按了會怎樣
    <Button
      aria-label={label}
      onClick={() => setOpen(!open)}
      className="size-24 flex-col gap-0.5 rounded-full p-0 font-bold transition-transform duration-press ease-out active:scale-[0.97]"
    >
      <span className="flex items-center gap-1 text-xs font-semibold opacity-70">
        {/* 開放中才有的呼吸點：投影到教室後面，光看顏色分不出開沒開 */}
        {open && (
          <span className="relative flex size-2">
            <span className="bg-ink/40 absolute inline-flex size-full animate-ping rounded-full" />
            <span className="bg-ink relative inline-flex size-2 rounded-full" />
          </span>
        )}
        {open ? "搶答中" : "搶答"}
      </span>
      <span className="text-xl leading-tight">
        {open ? "停止" : order.length > 0 ? "下一題" : "開始"}
      </span>
    </Button>
  );
}

/**
 * 連線搶答的按鈴順序。沒開連線就不出現，
 * 沒用這個功能的老師看到的計分板跟以前一模一樣。
 */
export function BuzzBar() {
  const { code, enabled, order } = useBuzzStore();
  const { playBonusSound } = useSound();
  const sound = useScoreboardStore((s) => s.sound);

  // 有人按鈴就叮一聲；只有第一個按的才叫，後面的跟著響會蓋掉重點
  useEffect(
    () => onBuzz((rank) => rank === 1 && sound && playBonusSound()),
    [sound, playBonusSound],
  );

  if (!enabled || !code) return null;

  return (
    // 投影到教室後排也要讀得到：第一名最大，其他人仍比內文大一階
    <ol className="flex flex-wrap items-center justify-center gap-3">
      {order.map((b, i) => (
        <li
          key={b.id}
          // 名次一個個進場，眼睛跟得上誰先誰後
          style={{ animationDelay: `${i * 50}ms` }}
          className={`animate-in fade-in slide-in-from-bottom-2 fill-mode-both flex items-center gap-2 rounded-full border font-semibold duration-200 ease-out ${
            i === 0
              ? "bg-brand-yellow/25 border-brand-yellow text-ink px-6 py-2 text-3xl"
              : "bg-paper-warm border-ink/10 text-ink-soft px-4 py-1.5 text-xl"
          }`}
        >
          <span className="tabular-nums opacity-60">{i + 1}</span>
          {b.name}
        </li>
      ))}
      {/* 還沒人按：放一顆隱形的第一名名牌撐住高度，有人按鈴時卡片不會被往下推 */}
      {order.length === 0 && (
        <li aria-hidden className="invisible rounded-full border px-6 py-2 text-3xl font-semibold">
          {/* 要寫成字串：JSX 會吃掉單獨一行的空白，li 就撐不出行高 */}
          {"　"}
        </li>
      )}
    </ol>
  );
}

const TOOL = "size-16 flex-col gap-0 rounded-full p-0 transition-[transform,background-color,color] duration-press ease-out active:scale-[0.97]";

/** 右下角：一次幾分、復原、扣分、搶答。計分板上只有組名和分數，會按的都收在這裡 */
export function Tools({ minus, onMinus }: { minus: boolean; onMinus: (on: boolean) => void }) {
  const { step, setStep, history, undo } = useScoreboardStore();
  const [open, setOpen] = useState(false);
  return (
    <div data-score-tools>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" aria-label={`一次加減 ${step} 分`} className={TOOL}>
            <span className="text-muted-foreground text-xs font-semibold">一次</span>
            <span className="text-base leading-tight font-bold tabular-nums">{step} 分</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent side="left" sideOffset={12} className="w-auto rounded-2xl p-1.5">
          <ul role="menu" aria-label="一次加減幾分" className="flex flex-col">
            {STEPS.map((n) => (
              <li key={n}>
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={step === n}
                  onClick={() => {
                    setStep(n);
                    setOpen(false);
                  }}
                  className={cn(
                    "duration-hover flex w-28 items-center justify-between rounded-xl px-3 py-2 text-base font-semibold tabular-nums transition-colors",
                    step === n ? "bg-secondary text-ink" : "text-ink-soft hover:bg-muted hover:text-ink",
                  )}
                >
                  {n} 分
                  {step === n && <Check className="size-4" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
      <Button variant="outline" disabled={!history.length} onClick={undo} className={cn(TOOL, "disabled:text-ink/35 text-base font-bold disabled:opacity-100")}>
        復原
      </Button>
      <Button
        variant="outline"
        aria-pressed={minus}
        aria-label={minus ? "取消扣分" : `扣分，下一格減 ${step} 分`}
        onClick={() => onMinus(!minus)}
        className={cn(TOOL, minus && "bg-danger border-danger text-paper hover:bg-danger/90 hover:text-paper")}
      >
        <span className={cn("text-xs font-semibold", !minus && "text-muted-foreground")}>扣分</span>
        <span className="text-base leading-tight font-bold tabular-nums">−{step}</span>
      </Button>
      <BuzzToggle />
    </div>
  );
}

/** 計分板的格子：組名和分數。給了 onTap 才能按；設定頁的平面預覽也用它 */
export function Cards({ minus = false, onTap }: { minus?: boolean; onTap?: (id: number) => void }) {
  const { step } = useScoreboardStore();
  const teams = useScoreboardStore(activeTeams);
  const grid = useRef<HTMLDivElement>(null);
  const cols = useFitColumns(teams.length, grid);
  const scores = teams.map((t) => t.score);
  const ahead = leaders(scores);

  return (
    <div
      ref={grid}
      data-score-grid
      style={
        {
          "--digits": digits(scores),
          gridTemplateColumns: cols ? `repeat(${cols}, minmax(0, 1fr))` : undefined,
        } as CSSProperties
      }
      className="grid w-full gap-3 sm:gap-4"
    >
      {/* 連線模式剛開房、還沒人掃進來：格子是空的，給一句話交代在等什麼 */}
      {teams.length === 0 && (
        <p className="text-ink-soft col-span-full py-16 text-center text-lg">
          等學生掃 QR 加入，加一個就多一格。
        </p>
      )}
      {teams.map((t, i) => {
        const color = teamColor(i, teams.length);
        return (
          <div
            key={t.id}
            data-score-card
            data-lead={ahead.has(i) || undefined}
            className={cn(
              "bg-card border-border data-lead:bg-brand-yellow data-lead:border-brand-yellow relative flex touch-manipulation flex-col items-center justify-center rounded-2xl border select-none",
              "transition-[background-color,border-color,transform] duration-200 ease-out has-[button:active]:scale-[0.985]",
              minus && "outline-danger outline-3 -outline-offset-3",
            )}
          >
            <span data-score-name className="text-ink flex max-w-full items-center gap-[0.4em] px-[0.75em] font-bold">
              {color && (
                <span aria-hidden className="ring-card size-[0.7em] shrink-0 rounded-[0.2em] ring-[0.08em]" style={{ background: color }} />
              )}
              <span className="truncate">{t.name}</span>
            </span>
            <Score value={t.score} />
            {/* 整格都是按鈕：上課要能隨手一點就加分，不用瞄準；連按也不會把字反白 */}
            {onTap && (
              <button
                type="button"
                aria-label={`${t.name} ${minus ? "減" : "加"} ${step} 分`}
                onClick={() => onTap(t.id)}
                className="focus-visible:ring-ring absolute inset-0 cursor-pointer rounded-2xl outline-none focus-visible:ring-4"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** 點一組加分。按了「扣分」的下一次是扣，扣完就回到加分，不會忘記切回來 */
export function useScoring() {
  const { step, sound, addScore } = useScoreboardStore();
  const { playAddSound, playSubtractSound } = useSound();
  const [minus, setMinus] = useState(false);
  const score = (id: number) => {
    const total = () => activeTeams(useScoreboardStore.getState()).find((t) => t.id === id)?.score;
    const before = total();
    addScore(id, minus ? -step : step);
    // 翻頁記分牌翻到底了：什麼都沒發生要講原因
    if (total() === before) toast.info(minus ? "已經是 0 分了" : `翻頁記分牌最多翻到 ${DUEL_MAX} 分`, { id: "duel-limit", duration: 2000 });
    else if (sound) (minus ? playSubtractSound : playAddSound)();
    setMinus(false);
  };
  return { minus, setMinus, score };
}

export function Scoreboard() {
  const { minus, setMinus, score } = useScoring();
  const buzzing = useBuzzStore((s) => s.enabled);

  return (
    <div data-score-root data-buzz={buzzing || undefined} className="animate-in fade-in-0 bg-paper duration-200">
      <BuzzBar />
      <Cards minus={minus} onTap={score} />
      <Tools minus={minus} onMinus={setMinus} />
    </div>
  );
}
