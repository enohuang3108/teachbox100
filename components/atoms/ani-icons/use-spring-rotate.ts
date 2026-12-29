import { useCallback, useEffect, useRef } from "react";

/**
 * 圖示滑過時轉一下的彈簧，公式與停下的條件跟 motion 一樣：轉到一半改方向，從當下的角度與速度接著走。
 * 單元頁的頂列每頁都有這兩顆圖示，為了它們載入整套 motion 要多約 44 KB。
 */
export function useSpringRotate({ to, stiffness, damping }: { to: number; stiffness: number; damping: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const state = useRef({ angle: 0, speed: 0, frame: 0 });
  useEffect(() => {
    const spring = state.current;
    return () => cancelAnimationFrame(spring.frame);
  }, []);

  const start = useCallback((name: "animate" | "normal") => {
    const spring = state.current;
    const target = name === "animate" ? to : 0;
    cancelAnimationFrame(spring.frame);
    const omega = Math.sqrt(stiffness);
    const decay = damping / 2;
    const wave = Math.sqrt(omega * omega - decay * decay);
    const far = target - spring.angle;
    const push = (decay * far - spring.speed) / wave;
    const began = performance.now();
    const step = (now: number) => {
      const t = Math.max(0, now - began) / 1000;
      const fade = Math.exp(-decay * t);
      const [sin, cos] = [Math.sin(wave * t), Math.cos(wave * t)];
      const left = fade * (push * sin + far * cos);
      spring.angle = target - left;
      spring.speed = decay * left - fade * wave * (push * cos - far * sin);
      const done = t > 0 && Math.abs(spring.speed) <= 2 && Math.abs(left) <= 0.5;
      if (done) Object.assign(spring, { angle: target, speed: 0 });
      if (ref.current) ref.current.style.transform = spring.angle ? `rotate(${spring.angle}deg)` : "none";
      if (!done) spring.frame = requestAnimationFrame(step);
    };
    spring.frame = requestAnimationFrame(step);
  }, [to, stiffness, damping]);
  return [ref, start] as const;
}
