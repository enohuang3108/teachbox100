"use client";

import { Person } from "@/components/sponsor/Person";
import type { Walker } from "@/lib/sponsor";
import { stroll, type Spot } from "@/lib/sponsor-stroll";
import { useLayoutEffect, useRef } from "react";

/** 背對著我們時，咖啡換到身體另一側、被身體擋住 */
const BEHIND = "translate(calc(var(--u) * var(--back-x)), calc(var(--u) * var(--back-y)))";
/** 杯子送到嘴邊的樣子，跟 plaza.css 的 cup-drink 同一個姿勢 */
const AT_MOUTH = "translate(calc(var(--u) * var(--sip-x)), calc(var(--u) * var(--sip-y))) rotate(-52deg)";

/** 前後能走的範圍佔一格高度的幾成，跟 plaza.css 的 --deep-way 一樣 */
const ROAM = 0.58;

/** 在自己那一格裡散步的小人，前後左右都走。路線每次打開頁面重新排（lib/sponsor-stroll.ts），交給瀏覽器的動畫引擎跑，不佔主執行緒 */
export function Stroller({ who, theme, first, tag }: { who: Walker; theme: string; first: 1 | -1; tag?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const walk = ref.current;
    if (!walk?.parentElement) return;
    const find = (name: string) => walk.querySelector<HTMLElement>(`.person-${name}`)!;
    const frame = find("frame"), unit = frame.offsetHeight / 6, sip = who.cups === 1;
    const cell = walk.parentElement, steps = stroll({ wide: Math.max(1, cell.clientWidth / unit - 6.4), deep: (cell.clientHeight / unit) * ROAM, sip, first });
    const total = steps.reduce((sum, s) => sum + s.time, 0);
    const place = (at: Spot) => `translate(calc(var(--wide) * ${at.x.toFixed(4)}), calc(var(--deep-way) * ${at.y.toFixed(4)}))`;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      walk.style.transform = place(steps[0].from);
      return;
    }

    const go: Keyframe[] = [], away: Keyframe[] = [], hands: Keyframe[] = [], turn: Keyframe[] = [], moving: Keyframe[] = [], still: Keyframe[] = [], pose: Keyframe[] = [], cup: Keyframe[] = [];
    let t = 0;
    for (const s of steps) {
      const offset = Math.min(1, t / total), after = (sec: number) => Math.min(1, (t + sec) / total), hold = { offset, easing: "step-end" };
      const standing = s.from === s.to;
      go.push({ offset, transform: place(s.from) });
      turn.push({ ...hold, transform: `scaleX(${s.face})` });
      moving.push({ ...hold, opacity: standing || s.back ? 0 : 1 });
      away.push({ ...hold, opacity: s.back ? 1 : 0 });
      hands.push({ ...hold, transform: s.back ? BEHIND : "none", zIndex: s.back ? -1 : 0 });
      still.push({ ...hold, opacity: standing ? 1 : 0 });
      pose.push({ ...hold, backgroundPositionX: s.sip ? "var(--lift)" : "0%" });
      if (s.sip) {
        // 舉起來 0.2 秒、喝、放下
        pose.push({ offset: after(0.2), easing: "step-end", backgroundPositionX: "100%" }, { offset: after(s.time - 0.2), easing: "step-end", backgroundPositionX: "var(--lift)" });
        cup.push({ offset, transform: "none", easing: "ease-in-out" }, { offset: after(0.35), transform: AT_MOUTH }, { offset: after(s.time - 0.35), transform: AT_MOUTH, easing: "ease-in-out" }, { offset: after(s.time), transform: "none" });
      }
      t += s.time;
    }
    const end = steps[steps.length - 1];
    go.push({ offset: 1, transform: place(end.to) });
    turn.push({ offset: 1, transform: `scaleX(${end.face})` });
    moving.push({ offset: 1, opacity: 0 });
    away.push({ offset: 1, opacity: 0 });
    hands.push({ offset: 1, transform: "none", zIndex: 0 });
    still.push({ offset: 1, opacity: 1 });
    pose.push({ offset: 1, backgroundPositionX: "0%" });

    // 從自己路線的中途接著走，才不會一打開大家同時起步、同時停
    const timing = { duration: total * 1000, iterations: Infinity, delay: -Math.random() * total * 1000 };
    const running = [walk.animate(go, timing), find("turn").animate(turn, timing), find("walk").animate(moving, timing), find("back").animate(away, timing), find("hold").animate(hands, timing), find("stand").animate(still, timing)];
    if (sip) running.push(find("stand").animate(pose, timing), walk.querySelector(".person-stack img")!.animate([{ offset: 0, transform: "none" }, ...cup, { offset: 1, transform: "none" }], timing));
    // 畫面外的人停下來：人一多，全部一起動白板會吃不消
    const watch = new IntersectionObserver(
      ([entry]) => {
        walk.toggleAttribute("data-off", !entry.isIntersecting);
        for (const a of running) if (entry.isIntersecting) a.play();
        else a.pause();
      },
      { rootMargin: "120px" },
    );
    watch.observe(frame);
    return () => {
      watch.disconnect();
      running.forEach((a) => a.cancel());
    };
  }, [who.cups, first, theme]);

  return (
    <span ref={ref} className="plaza-walk">
      <Person who={who} theme={theme} tag={tag} />
    </span>
  );
}
