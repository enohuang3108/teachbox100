import { DIFFICULTY_DOT } from "@/components/organisms/QuestionPreview";
import { DIFFICULTIES, DIFFICULTY_LABEL, type Difficulty } from "@/lib/questions/types";
import { cn } from "@/lib/utils";

/** 清單上的「8 題 ●簡單 6 ●困難 2」 */
export function BankFacts({ counts }: { counts: Record<Difficulty, number> }) {
  return (
    <>
      <span className="text-ink font-bold">{DIFFICULTIES.reduce((n, d) => n + counts[d], 0)} 題</span>
      {DIFFICULTIES.map(
        (d) =>
          counts[d] > 0 && (
            <span key={d} className="flex items-center gap-1.5">
              <span className={cn("size-2 rounded-full", DIFFICULTY_DOT[d])} aria-hidden />
              {DIFFICULTY_LABEL[d]} {counts[d]}
            </span>
          ),
      )}
    </>
  );
}
