import { Popover, PopoverContent, PopoverTrigger } from "@/components/atoms/shadcn/popover";
import { cn } from "@/lib/utils";
import type { Answered } from "./useQuiz";

/** 答過的每一題：對了，還是選了哪個錯的 */
export function AnswerLog({ history, className }: { history: Answered[]; className?: string }) {
  return (
    <ol className={cn("divide-border divide-y overflow-y-auto", className)}>
      {history.map((h, i) => {
        const right = h.picked === h.answer;
        return (
          <li key={i} className="text-body flex items-center justify-between gap-6 py-2 tabular-nums">
            <span className="text-ink font-bold">
              {h.a} × {h.b} = {h.answer}
            </span>
            <span className={cn("shrink-0 font-bold", right ? "text-success-ink" : "text-danger-ink")}>
              {right ? "答對" : `答錯（選 ${h.picked}）`}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** 作答中的紀錄縮成題目框上緣的一排點，一題一點；點開看每一題 */
export function AnswerDots({ history, count }: { history: Answered[]; count: number }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label="作答紀錄"
        className="border-brand-blue bg-card hover:bg-secondary duration-press pointer-events-auto flex min-h-10 cursor-pointer items-center gap-[clamp(2px,0.35cqw,6px)] rounded-full border-[clamp(2px,0.3cqw,5px)] px-3 transition-[background-color,transform] ease-out active:scale-[0.97] md:px-4"
      >
        {Array.from({ length: count }, (_, i) => {
          const h = history[i];
          return (
            <span
              key={i}
              className={cn(
                "size-[clamp(5px,0.75cqw,13px)] rounded-full",
                !h ? "bg-ink/15" : h.picked === h.answer ? "bg-success" : "bg-danger",
              )}
            />
          );
        })}
      </PopoverTrigger>
      <PopoverContent side="top" align="end" className="bg-card w-72 p-4">
        {history.length ? (
          <AnswerLog history={history} className="max-h-[40svh]" />
        ) : (
          <p className="text-ink-soft text-body">答完的題目會列在這裡。</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
