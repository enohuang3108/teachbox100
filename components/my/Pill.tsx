import { Button } from "@/components/atoms/shadcn/button";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

/** 主要動作實心、次要的淡框，跟首頁的藥丸同一套 */
export const Pill = ({ soft, className, ...props }: ComponentProps<typeof Button> & { soft?: boolean }) => (
  <Button
    {...props}
    className={cn(
      "duration-hover h-12 flex-1 rounded-full px-5 sm:max-w-48 lg:max-w-none text-base font-extrabold transition-[background-color,transform] ease-out active:scale-[0.97] lg:flex-none",
      soft ? "bg-paper text-ink ring-ink/15 hover:bg-sand ring-1" : "bg-ink text-paper hover:bg-ink/85",
      className,
    )}
  />
);
