import { Fragment } from "react";
import { blankParts, fillsOf } from "@/lib/questions/blank";
import { cn } from "@/lib/utils";

/** 題目文字。填空題的空格畫成方框；給了 answer 就把正確答案填進去，全班可以一起唸 */
export function QuestionText({ type, text, answer }: { type?: string; text: string; answer?: string }) {
  if (type !== "blank") return text;
  const parts = blankParts(text);
  const count = parts.length - 1;
  const fills = answer === undefined ? [] : fillsOf(answer, count);
  return parts.map((part, i) => (
    <Fragment key={i}>
      {part}
      {i < count && (
        <span
          data-blank={fills[i] ? "filled" : "empty"}
          className={cn(
            "mx-[0.15em] inline-block min-h-[1.35em] min-w-[1.5em] rounded-[0.25em] border-[max(2px,0.07em)] px-[0.2em] text-center align-middle leading-[1.25]",
            fills[i] ? "border-success bg-success-soft text-success-ink" : "border-ink bg-card border-dashed",
          )}
        >
          {fills[i] ?? (
            <>
              <span className="sr-only">空格</span>
              {/* 撐出一個字的高度，填進答案時題目才不會跳 */}
              <span aria-hidden>{"\u3000"}</span>
            </>
          )}
        </span>
      )}
    </Fragment>
  ));
}
