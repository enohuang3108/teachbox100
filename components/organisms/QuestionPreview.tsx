"use client";

import {
  DIFFICULTIES,
  DIFFICULTY_LABEL,
  difficultyOf,
  type Difficulty,
  type Question,
} from "@/lib/questions/types";
import { QuestionText } from "@/components/atoms/QuestionText";
import { ANSWER_LENGTH_LIMIT, answerLengthWarnings } from "@/lib/questions/answer-length";
import { cn } from "@/lib/utils";

// 難度點的顏色只給老師看（題目視窗不顯示），學生之間不會互相比較
export const DIFFICULTY_DOT: Record<Difficulty, string> = {
  easy: "bg-success",
  normal: "bg-warning",
  hard: "bg-danger",
};

/** 設定頁的題庫摘要：題數、各難度幾題，展開看全部。出題的單元共用 */
export function QuestionPreview({ questions }: { questions: Question[] }) {
  const counts = DIFFICULTIES.map(
    (d) => [d, questions.filter((q) => difficultyOf(q) === d).length] as const,
  );
  return (
    <div className="rounded-2xl border border-border bg-background">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-dashed border-border px-4 py-3">
        <span className="text-sm font-semibold text-ink">
          共 {questions.length} 題
        </span>
        {counts.map(([d, n]) => (
          <span
            key={d}
            className="flex items-center gap-1.5 text-caption text-muted-foreground"
          >
            <span className={cn("size-2 rounded-full", DIFFICULTY_DOT[d])} />
            {DIFFICULTY_LABEL[d]} {n}
          </span>
        ))}
      </div>
      <AnswerLengthNotice questions={questions} className="m-4" />
      <details className="group px-4 py-3">
        <summary className="cursor-pointer text-caption text-muted-foreground">
          預覽題目
        </summary>
        <div className="mt-2 max-h-60 overflow-auto">
          <table className="w-full border-collapse text-caption">
            <tbody>
              {questions.map((q, i) => (
                <tr key={q.id} className="border-b border-border/50">
                  <td className="p-1 align-top text-muted-foreground">
                    {i + 1}
                  </td>
                  <td className="p-1 align-top">
                    <span
                      aria-label={DIFFICULTY_LABEL[difficultyOf(q)]}
                      className={cn(
                        "mt-1.5 inline-block size-2 rounded-full",
                        DIFFICULTY_DOT[difficultyOf(q)],
                      )}
                    />
                  </td>
                  <td className="p-1 align-top">
                    <QuestionText type={q.type} text={q.text} />
                    {q.options && (
                      <span className="text-muted-foreground">
                        {" "}
                        （{q.options.join("／")}）
                      </span>
                    )}
                  </td>
                  <td className="p-1 align-top text-muted-foreground">
                    {q.answer}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

/** 選項或答案太長的提醒；不擋匯入 */
export function AnswerLengthNotice({ questions, className }: { questions: Question[]; className?: string }) {
  const warnings = answerLengthWarnings(questions);
  if (warnings.length === 0) return null;
  return (
    <div role="status" className={cn("rounded-xl bg-warning-soft px-4 py-3 text-caption text-warning-ink", className)}>
      <p>有 {warnings.length} 個選項或答案超過 {ANSWER_LENGTH_LIMIT} 個字（英文 {ANSWER_LENGTH_LIMIT * 2} 個字母），仍可使用。建議縮短文字，方便全班閱讀。</p>
      <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto break-words">
        {warnings.map((warning) => (
          <li key={`${warning.questionNumber}-${warning.label}`}>
            第 {warning.questionNumber} 題・{warning.label}：{warning.text}（{warning.length} 字）
          </li>
        ))}
      </ul>
    </div>
  );
}
