import { ballOf } from "@/lib/ladder/colors";
import { cn } from "@/lib/utils";

/** 一個人的彈珠，跟 3D 彈珠台上的同一顆 */
export function Ball({ player, className, ref }: { player: number; className?: string; ref?: React.Ref<HTMLSpanElement> }) {
  const { body, band } = ballOf(player);
  return (
    <span
      ref={ref}
      aria-hidden
      className={cn("block shrink-0 -rotate-20 rounded-full", className)}
      style={{ background: `linear-gradient(${body} 36%, ${band} 36% 64%, ${body} 64%)`, boxShadow: "inset -0.15em -0.15em 0 rgb(0 0 0 / 0.14)" }}
    />
  );
}
