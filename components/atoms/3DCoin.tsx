import { cn } from "@/lib/utils";
import Image from "next/image";

/** 會翻面的錢幣照片：front 改變時繞直軸轉半圈。寬度由 className 給 */
export default function ThreeDCoin({
  coinValue,
  front = true,
  className,
}: {
  coinValue: number;
  front?: boolean;
  className?: string;
}) {
  const [width, height] = coinValue >= 100 ? [750, 340] : [600, 600];
  return (
    <div className={cn("relative mx-auto [perspective:2000px]", className)}>
      <div
        className={cn(
          "relative duration-(--duration-flip) w-full transition-transform ease-in-out [transform-style:preserve-3d] motion-reduce:transition-none",
          !front && "[transform:rotateY(180deg)]",
        )}
      >
        {(["正面", "背面"] as const).map((side) => (
          <Image
            key={side}
            src={`/images/coins/${coinValue}${side === "正面" ? "" : "_back"}.webp`}
            alt={`${coinValue}元 ${side}`}
            aria-hidden={(side === "正面") !== front}
            width={width}
            height={height}
            className={cn("h-auto w-full [backface-visibility:hidden]", side === "背面" && "absolute inset-0 [transform:rotateY(180deg)]")}
          />
        ))}
      </div>
    </div>
  );
}
