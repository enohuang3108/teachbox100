import { RadioGroup, RadioGroupItem } from "@/components/atoms/shadcn/radio-group";
import { cn } from "@/lib/utils";
import { SELECTED_OPTION } from "@/lib/ui-classes";

const LABELS = {
  ordered: "由小到大",
  random: "隨機排列",
};

export function CoinsOrder({
  isOrdered,
  setIsOrdered,
}: {
  isOrdered: boolean;
  setIsOrdered: (isOrdered: boolean) => void;
}) {
  return (
    <div className="space-y-2">
      <h4 className="text-ink text-sm font-medium">錢的排列</h4>
      <RadioGroup
        aria-label="錢的排列"
        value={isOrdered ? "ordered" : "random"}
        onValueChange={(value) => setIsOrdered(value === "ordered")}
        className="space-y-2"
      >
        {Object.entries(LABELS).map(([value, label]) => (
          <label key={value} className="group block" htmlFor={`order-${value}`}>
            <div
              className={cn(
                "flex w-full cursor-pointer items-center space-x-2 rounded-full border p-2 transition-colors",
                SELECTED_OPTION,
              )}
            >
              <RadioGroupItem value={value} id={`order-${value}`} />
              <span className="text-sm font-medium">{label}</span>
            </div>
          </label>
        ))}
      </RadioGroup>
    </div>
  );
}
