import { useEffect, useRef } from "react";
import { LAYOUTS, PUPPET_VIEW, puppetFrame, puppetPose, type PuppetKind } from "@/lib/quest/puppet";
import { cn } from "@/lib/utils";

/**
 * 皮影偶怪物：零件圖疊在一張 SVG 裡，每一格用 requestAnimationFrame 直接改 transform（不經過 React 重繪）。
 * 方框怎麼框見 puppetFrame。
 * knocked：被打倒的那一份，鍋子會先被打飛；整隻往走廊深處飛走的動作由外層 CSS（quest-defeat）負責。
 */

export function Puppet({
  kind,
  knocked = false,
  className,
  onAnimationEnd,
}: {
  kind: PuppetKind;
  knocked?: boolean;
  className?: string;
  onAnimationEnd?: () => void;
}) {
  const L = LAYOUTS[kind];
  const body = useRef<SVGImageElement>(null);
  const face = useRef<SVGImageElement>(null);
  const closed = useRef<SVGImageElement>(null);
  const hat = useRef<SVGImageElement>(null);

  useEffect(() => {
    const start = performance.now();
    const apply = (t: number) => {
      const pose = puppetPose(kind, t, knocked ? t : null);
      body.current?.setAttribute("transform", pose.body);
      face.current?.setAttribute("transform", pose.face);
      closed.current?.setAttribute("transform", pose.face);
      hat.current?.setAttribute("transform", pose.hat);
      face.current?.setAttribute("visibility", pose.blink ? "hidden" : "visible");
      closed.current?.setAttribute("visibility", pose.blink ? "visible" : "hidden");
    };
    // 減少動態效果：停在第一格（被打倒那份還是要讓鍋子飛走，外層動畫會在 1ms 內結束）
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      apply(0);
      return;
    }
    let frame = requestAnimationFrame(function tick(now) {
      apply(now - start);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [kind, knocked]);

  const { left, top, feet } = puppetFrame(kind);
  const src = (name: string) => `/images/quest/${kind}/${name}.webp`;
  const image = (name: "body" | "open" | "closed" | "hat", ref: React.RefObject<SVGImageElement | null>) => {
    const box = L[name];
    // 閉眼那片一開始藏著，第一格動畫前才不會閃一下
    const hidden = name === "closed" ? "hidden" : undefined;
    return box ? <image ref={ref} href={src(name)} x={box.x} y={box.y} width={box.w} height={box.h} preserveAspectRatio="none" visibility={hidden} /> : null;
  };

  return (
    <svg
      viewBox={`${left} ${top} ${PUPPET_VIEW} ${PUPPET_VIEW}`}
      aria-hidden
      className={cn("overflow-visible", className)}
      // 只認自己這層的動畫（被打飛），不理裡面的
      onAnimationEnd={(event) => event.target === event.currentTarget && onAnimationEnd?.()}
    >
      <ellipse cx={L.body.x + L.body.w / 2} cy={feet - 6} rx={L.body.w * 0.4} ry={26} fill="var(--quest-line)" fillOpacity={0.14} />
      {image("body", body)}
      {image("open", face)}
      {image("closed", closed)}
      {image("hat", hat)}
    </svg>
  );
}
