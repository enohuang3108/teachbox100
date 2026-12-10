/**
 * 打怪闖關的皮影偶怪物：圖由 API 生成、切成零件（見 scripts/quest-art/README.md），動作由這裡的純函數決定。
 * 座標都是全身圖的 1024 座標；零件圖在 public/images/quest/<kind>/。
 */

export type PuppetKind = "orc" | "slime";
type Box = { x: number; y: number; w: number; h: number };
type Layout = { body: Box; open: Box; closed: Box; hat?: Box };

// scripts/quest-art/build.py 輸出的 layout.js
export const LAYOUTS: Record<PuppetKind, Layout> = {
  orc: {
    body: { x: 45, y: 147, w: 960, h: 861 },
    open: { x: 369, y: 19, w: 428, h: 445 },
    closed: { x: 369, y: 19, w: 428, h: 445 },
  },
  slime: {
    hat: { x: 229, y: 104, w: 606, h: 332 },
    body: { x: 38, y: 285, w: 956, h: 637 },
    open: { x: 609, y: 535, w: 240, h: 123 },
    closed: { x: 609, y: 535, w: 240, h: 123 },
  },
};

const MOTION = {
  // 獸人：3 秒呼吸一輪；頭晚一點跟上並微微點頭
  orc: { period: 3000, stretch: 0.016, squeeze: 0.005, faceLag: 0.35, nod: 1.6, hatTilt: 0, hatTiltLag: 0 },
  // 史萊姆：幅度跟獸人差不多；鍋子跟身體頂端同步上下，只輕輕搖
  slime: { period: 2800, stretch: 0.018, squeeze: 0.008, faceLag: 0.25, nod: 0, hatTilt: 1.5, hatTiltLag: 1.2 },
} as const;

/** 被擊飛時帽子先被打掉的那段（毫秒）；整隻的飛行由外層 CSS（quest-defeat）負責 */
const POP_DELAY = 80;
const POP = 600;

/** 3.7 秒眨一次眼，閉眼 130ms */
const BLINK_EVERY = 3700;
const BLINK = 130;

export type PuppetPose = { body: string; face: string; hat: string; blink: boolean };

const about = (x: number, y: number, inner: string) => `translate(${x} ${y}) ${inner} translate(${-x} ${-y})`;

/**
 * t：毫秒；knock：被擊飛後經過的毫秒（沒被擊飛就給 null）。回傳每片零件的 SVG transform。
 * 身體以底部中心縮放；臉與帽子跟著身體表面那一點移動，臉晚一點、帽子同步。
 */
export function puppetPose(kind: PuppetKind, t: number, knock: number | null = null): PuppetPose {
  const L = LAYOUTS[kind];
  const m = MOTION[kind];
  const wave = (lag = 0) => Math.sin((2 * Math.PI * t) / m.period - lag);
  const scaleAt = (lag: number) => [1 - m.squeeze * wave(lag), 1 + m.stretch * wave(lag)] as const;
  const bottom = L.body.y + L.body.h;
  const centerX = L.body.x + L.body.w / 2;
  // 身體以底部中心縮放時，(x, y) 這一點會移多少
  const follow = (x: number, y: number, [sx, sy]: readonly [number, number]) => [(x - centerX) * (sx - 1), (y - bottom) * (sy - 1)];

  const [sx, sy] = scaleAt(0);
  const body = about(centerX, bottom, `scale(${sx} ${sy})`);

  const F = L.open;
  const [fx, fy] = follow(F.x + F.w / 2, F.y + F.h, scaleAt(m.faceLag));
  const face = `translate(${fx} ${fy}) rotate(${m.nod * wave(0.9)} ${F.x + F.w * 0.35} ${F.y + F.h * 0.9})`;

  let hat = "";
  if (L.hat) {
    const H = L.hat;
    const [hx, hy] = follow(H.x + H.w / 2, H.y + H.h, scaleAt(0));
    let pop = "";
    if (knock !== null && knock > POP_DELAY) {
      // 鍋子被打掉：往上、往後飛並轉圈，比身體飛得更高
      const p = Math.min(1, (knock - POP_DELAY) / POP);
      const e = 1 - (1 - p) ** 3;
      pop = `translate(${-140 * e} ${-420 * e}) rotate(${-420 * e} ${H.x + H.w / 2} ${H.y + H.h / 2})`;
    }
    hat = `${pop} translate(${hx} ${hy}) rotate(${m.hatTilt * wave(m.hatTiltLag)} ${H.x + H.w / 2} ${H.y + H.h})`;
  }

  return { body, face, hat, blink: knock === null && t % BLINK_EVERY < BLINK };
}

/** 正方形視窗的邊長（全身圖座標）；比全身圖 1024 稍大，留地影與待命動作的空間 */
export const PUPPET_VIEW = 1100;

/**
 * 視窗怎麼框：比照舊的手繪怪物，腳踩在方框 110/120 高的地方，FoeView 的位置換算不用改。
 * headroom：角色頭頂在方框裡的高度比例（0 = 方框頂），血條名牌貼在這裡
 */
export function puppetFrame(kind: PuppetKind) {
  const L = LAYOUTS[kind];
  const boxes = [L.body, L.open, L.hat].filter((b): b is Box => b !== undefined);
  const feet = Math.max(...boxes.map((b) => b.y + b.h));
  const top = feet - (PUPPET_VIEW * 110) / 120;
  const left = L.body.x + L.body.w / 2 - PUPPET_VIEW / 2;
  const head = Math.min(...boxes.map((b) => b.y));
  return { left, top, feet, headroom: (head - top) / PUPPET_VIEW };
}

/** 一場的第幾隻用哪個角色：史萊姆、獸人輪流，最後一關（魔王）固定獸人 */
export function puppetFor(index: number, total: number): PuppetKind {
  if (index === total - 1) return "orc";
  return index % 2 === 0 ? "slime" : "orc";
}
