import { useEffect, useId, useRef, useState } from "react";

/**
 * 打怪闖關的地下城：一點透視的磚牆走廊，打倒一隻怪物就往裡面走一段。
 * 用世界座標畫：走廊寬 2（x = ±1），眼睛高度 0，地板在 y = 0.75、天花板在 y = -1.35，
 * z 是離鏡頭的距離。camera 往前加，所有東西的 z 就變小、往畫面外散開，看起來是往前走。
 * 越遠越淡，淡進走廊盡頭的霧色；配色在 globals.css 的 --quest-*。
 */

const LINE = "var(--quest-line)";
const FLOOR = 0.75;
const CEILING = -1.35;
const ROWS = 6;
const NEAR = 0.06;
const FAR = 14;

/** 消失點與焦距；怪物也用這組換算位置，才會站在地板上 */
export function lens(width: number, height: number) {
  return { cx: width / 2, cy: height * 0.3, f: Math.min(width * 0.45, height * 0.62) };
}

/** 越遠越淡：4 以內不淡，到 FAR 完全融進霧裡 */
const fog = (z: number) => Math.min(1, Math.max(0, 1 - (z - 4) / (FAR - 4)));

export function Corridor({ width, height, camera }: { width: number; height: number; camera: number }) {
  const { cx, cy, f } = lens(width, height);
  const id = useId().replace(/:/g, "");
  // 模糊的量以 1000px 寬的畫面為準，畫面大就糊多一點
  const scale = Math.max(width, height) / 1000;
  const p = (x: number, y: number, z: number) => `${(cx + (f * x) / z).toFixed(1)},${(cy + (f * y) / z).toFixed(1)}`;
  const quad = (a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) =>
    [a, b, c, d].map((v) => p(...v)).join(" ");

  // 圓角四邊形：每個角沿兩條邊各退一段（邊長的 22%），再用二次曲線接起來。
  // 退的量跟著邊長走，遠的磚角小、近的磚角大，一排磚的高低才對得齊（用描邊做圓角會不齊）
  const rounded = (...corners: [number, number, number][]) => {
    const pts = corners.map((v) => p(...v).split(",").map(Number));
    const n = pts.length;
    const lerp = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    let d = "";
    for (let i = 0; i < n; i += 1) {
      const prev = pts[(i + n - 1) % n];
      const cur = pts[i];
      const next = pts[(i + 1) % n];
      const a = lerp(cur, prev, 0.22);
      const b = lerp(cur, next, 0.22);
      d += `${i ? "L" : "M"}${a[0].toFixed(1)},${a[1].toFixed(1)} Q${cur[0].toFixed(1)},${cur[1].toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)} `;
    }
    return `${d}Z`;
  };

  const segments: React.ReactNode[] = [];
  // 從最遠畫到最近，近的蓋住遠的
  for (let k = Math.floor(camera + FAR); k >= Math.floor(camera) - 1; k -= 1) {
    const z0 = Math.max(NEAR, k - camera);
    const z1 = k + 1 - camera;
    if (z1 <= NEAR) continue;
    const alpha = fog((z0 + z1) / 2);
    if (alpha <= 0) continue;
    const bricks = [];
    for (let r = 0; r < ROWS; r += 1) {
      // 磚塊往內縮一圈留出灰縫，四個角畫成圓角（見 rounded）
      const top = CEILING + ((FLOOR - CEILING) * r) / ROWS + 0.07;
      const bottom = CEILING + ((FLOOR - CEILING) * (r + 1)) / ROWS - 0.07;
      // 單數排錯開半塊
      const shift = r % 2 ? 0.5 : 0;
      const a = Math.max(NEAR, k + shift - camera + 0.1);
      const b = k + 1 + shift - camera - 0.1;
      if (b <= NEAR) continue;
      const tone = (k * 5 + r * 3) % 4 === 0 ? "var(--quest-brick)" : "var(--quest-wall)";
      for (const side of [-1, 1]) {
        bricks.push(
          <path key={`${r}${side}`} d={rounded([side, top, a], [side, top, b], [side, bottom, b], [side, bottom, a])} fill={tone} />,
        );
      }
    }
    segments.push(
      <g key={k} opacity={alpha}>
        <polygon points={quad([-1, FLOOR, z0], [1, FLOOR, z0], [1, FLOOR, z1], [-1, FLOOR, z1])} fill="var(--quest-floor)" />
        <polygon points={quad([-1, CEILING, z0], [1, CEILING, z0], [1, CEILING, z1], [-1, CEILING, z1])} fill="var(--quest-ceiling)" />
        <polygon points={quad([-1, CEILING, z0], [-1, CEILING, z1], [-1, FLOOR, z1], [-1, FLOOR, z0])} fill="var(--quest-stone)" />
        <polygon points={quad([1, CEILING, z0], [1, CEILING, z1], [1, FLOOR, z1], [1, FLOOR, z0])} fill="var(--quest-stone)" />
        {bricks}
        {/* 地磚：跟牆一樣的圓角石塊，一段兩排、每排四塊，單數排錯開半塊；縫是地板的深褐色 */}
        {[0, 0.5].flatMap((row) => {
          const a = Math.max(NEAR, k + row - camera + 0.05);
          const b = k + row + 0.5 - camera - 0.05;
          if (b <= NEAR) return [];
          const shift = row ? 0.25 : 0;
          return [-1.25, -0.75, -0.25, 0.25, 0.75].map((left) => {
            const x0 = Math.max(-1, left + shift + 0.04);
            const x1 = Math.min(1, left + shift + 0.5 - 0.04);
            if (x1 <= x0) return null;
            const tone = (k * 3 + (left + 2) * 4 + row * 2) % 3 === 0 ? "var(--quest-floor-tile-dark)" : "var(--quest-floor-tile)";
            return (
              <path key={`f${row}${left}`} d={rounded([x0, FLOOR, a], [x1, FLOOR, a], [x1, FLOOR, b], [x0, FLOOR, b])} fill={tone} />
            );
          });
        })}
        <path d={`M${p(-1, CEILING, z1)} L${p(1, CEILING, z1)}`} stroke={LINE} strokeOpacity={0.08} strokeWidth="1.4" />
        {k % 3 === 0 &&
          [-1, 1].map((side) => {
            const z = k + 0.5 - camera;
            if (z <= 0.2) return null;
            const size = (f * 0.5) / z / 90;
            const [x, y] = p(side * 0.97, -0.3, z).split(",").map(Number);
            return (
              <g key={side} transform={`translate(${x} ${y}) scale(${side * size} ${size}) translate(-20 -62)`}>
                <TorchArt />
              </g>
            );
          })}
      </g>,
    );
  }

  return (
    <svg aria-hidden viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 size-full">
      {/* 景深：整條走廊先畫一份模糊的，再疊一份清楚的，清楚那份用中間不透明、往外漸淡的遮罩，
          焦點（怪物站的地方）清楚、越靠畫面邊緣（越近的牆）越糊，中間沒有硬邊 */}
      <defs>
        <filter id={`${id}-blur`} x="-5%" y="-5%" width="110%" height="110%">
          <feGaussianBlur stdDeviation={1.6 * scale} />
        </filter>
        <radialGradient id={`${id}-focus`} cx={cx} cy={cy + height * 0.12} r={Math.max(width, height) * 0.62} gradientUnits="userSpaceOnUse"
          gradientTransform={`translate(${cx} ${cy + height * 0.12}) scale(${(width * 0.9) / Math.max(width, height)} ${(height * 1.1) / Math.max(width, height)}) translate(${-cx} ${-(cy + height * 0.12)})`}>
          <stop offset="0" stopColor="white" />
          <stop offset="0.55" stopColor="white" />
          <stop offset="1" stopColor="black" />
        </radialGradient>
        <mask id={`${id}-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}>
          <rect width={width} height={height} fill={`url(#${id}-focus)`} />
        </mask>
      </defs>
      <g filter={`url(#${id}-blur)`}>
        <rect width={width} height={height} fill="var(--quest-fog)" />
        {segments}
      </g>
      <g mask={`url(#${id}-mask)`}>
        <rect width={width} height={height} fill="var(--quest-fog)" />
        {segments}
      </g>
    </svg>
  );
}

function TorchArt() {
  return (
    <>
      {/* 火焰：外黃內白，底部固定、尖端晃 */}
      <g className="quest-flame">
        <path d="M20 4 C28 14 32 22 30 32 C29 39 24 42 20 42 C16 42 11 39 10 32 C9 24 14 18 16 10 C18 16 19 18 21 18 C21 12 20 8 20 4 Z" style={{ fill: "var(--quest-crown)" }} stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M20 22 C24 27 25 31 24 35 C23 38 21 39 20 39 C18 39 16 38 16 35 C15 31 17 27 20 22 Z" style={{ fill: "var(--quest-puff)" }} />
      </g>
      {/* 碗、木柄、牆上的鐵架 */}
      <path d="M8 40 H32 L28 50 H12 Z" style={{ fill: "var(--quest-iron)" }} stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M16 50 H24 L22 82 H18 Z" style={{ fill: "var(--quest-tunic)" }} stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="10" y="60" width="20" height="6" rx="2" style={{ fill: "var(--quest-iron)" }} stroke={LINE} strokeWidth="2.5" />
    </>
  );
}

/** 每打倒一隻往前走 4 格；怪物先飛走，鏡頭才開始走 */
export const STEP = 4;
export const FLY_MS = 650;
export const WALK_MS = 1100;

/** 鏡頭位置跟著第幾隻怪物走；重新開始（往回）直接跳過去，不倒著走 */
export function useCamera(index: number) {
  const target = index * STEP;
  const [camera, setCamera] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    if (from === target) return;
    if (target < from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.current = target;
      setCamera(target);
      return;
    }
    const begin = performance.now() + FLY_MS;
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, Math.max(0, (now - begin) / WALK_MS));
      const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      current.current = from + (target - from) * eased;
      setCamera(current.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return camera;
}

/** 設定頁巡禮每秒往前走幾格：慢慢走、不停也不加減速 */
const TOUR_SPEED = 0.45;

/**
 * 設定頁巡禮的鏡頭：從 start 一路等速往前走；start 變成 undefined 就停在最後的位置，
 * 遊戲接著從那裡走。減少動態時停在起點。
 */
export function useTourCamera(start: number | undefined) {
  const [camera, setCamera] = useState(start ?? 0);
  useEffect(() => {
    if (start === undefined || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const begin = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      setCamera(start + ((now - begin) / 1000) * TOUR_SPEED);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [start]);
  return camera;
}

/** 量容器的實際大小，走廊與怪物都用像素座標算 */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * 比賽模式兩條走廊中間的石牆：一根寬石柱，石塊跟近處的牆磚差不多大、圓角、上下錯開，
 * 兩側壓暗面才有厚度；疊在兩邊走廊上面、邊緣清楚。石塊大小照柱子實際寬度算。
 */
export function StoneWall({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const id = useId().replace(/:/g, "");
  const [ref, size] = useSize<HTMLDivElement>();
  const w = size?.width ?? 60;
  const row = w * 0.62;
  const gap = Math.max(3, w * 0.07);
  const radius = w * 0.14;
  // 深褐色：縫是外框色，石塊是外框色調亮一點，兩種深淺交錯
  const stone = "color-mix(in oklab, var(--quest-line) 72%, var(--quest-wall))";
  const stoneDark = "color-mix(in oklab, var(--quest-line) 84%, var(--quest-wall))";
  return (
    <div ref={ref} aria-hidden className={className} style={style}>
      <svg className="size-full">
        <defs>
          <pattern id={`${id}s`} width={w} height={row * 2} patternUnits="userSpaceOnUse">
            <rect width={w} height={row * 2} fill="var(--quest-line)" />
            {/* 一排整塊、一排兩塊錯開 */}
            <rect x={gap} y={gap / 2} width={w - gap * 2} height={row - gap} rx={radius} fill={stone} />
            <rect x={-w * 0.45} y={row + gap / 2} width={w * 0.8 - gap} height={row - gap} rx={radius} fill={stoneDark} />
            <rect x={w * 0.35 + gap / 2} y={row + gap / 2} width={w * 0.8 - gap} height={row - gap} rx={radius} fill={stone} />
          </pattern>
          <linearGradient id={`${id}g`} x1="0" x2="1">
            <stop offset="0" stopColor="black" stopOpacity={0.3} />
            <stop offset="0.25" stopColor="black" stopOpacity={0} />
            <stop offset="0.75" stopColor="black" stopOpacity={0} />
            <stop offset="1" stopColor="black" stopOpacity={0.3} />
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id}s)`} />
        <rect width="100%" height="100%" fill={`url(#${id}g)`} />
      </svg>
    </div>
  );
}
