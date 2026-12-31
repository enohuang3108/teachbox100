import { DIFFICULTIES, DIFFICULTY_LABEL, type Difficulty } from "@/lib/questions/types";
import { cn } from "@/lib/utils";
import * as Radio from "@radix-ui/react-radio-group";

/** 選到的才上色：綠、黃、紅跟清單上的難度圓點同一套 */
const ON: Record<Difficulty, string> = {
  easy: "data-[state=checked]:bg-success data-[state=checked]:text-paper",
  normal: "data-[state=checked]:bg-warning data-[state=checked]:text-ink",
  hard: "data-[state=checked]:bg-danger data-[state=checked]:text-paper",
};

/** 一題的難度，三選一 */
export function DifficultyTabs({ label, value, onChange }: { label: string; value: Difficulty; onChange: (value: Difficulty) => void }) {
  return (
    <Radio.Root aria-label={label} value={value} onValueChange={(next) => onChange(next as Difficulty)} className="bg-sand inline-flex rounded-full p-[3px]">
      {DIFFICULTIES.map((d) => (
        <Radio.Item
          key={d}
          value={d}
          className={cn(
            "text-ink-soft data-[state=unchecked]:hover:bg-ink/8 focus-visible:ring-ring duration-hover h-9 cursor-pointer rounded-full px-3.5 text-sm font-bold whitespace-nowrap transition-[background-color,color,transform] ease-out outline-none focus-visible:ring-2 active:scale-[0.97]",
            ON[d],
          )}
        >
          {DIFFICULTY_LABEL[d]}
        </Radio.Item>
      ))}
    </Radio.Root>
  );
}
