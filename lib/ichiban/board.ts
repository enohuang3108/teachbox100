/** 票券模型的寬高；台上的籤等比縮放 */
export const TICKET = { w: 6.42, h: 2.67 };
/** 台上最多擺幾張。再多就看不清楚，抽走一張補一張 */
export const BOARD_MAX = 120;
const GAP = 0.36;
/** 斜台上排籤的範圍（寬、斜面方向的高），mid 是它的中央離斜面下緣多遠 */
export const FACE = { area: [10.2, 6] as [number, number], mid: 3.25 };
/** 拿下來、放回去、收走各花多久（毫秒）；頁面照 pick 的時間等票到了才讓人撕 */
export const BOARD_MS = { pick: 900, back: 600, gone: 450 };

/** 把 count 張橫放的籤排進 w × h 的台面，挑放得最大的欄數；回傳每張的中心（台面中央是 0,0）與縮放 */
export function boardLayout(count: number, w: number, h: number) {
  const n = Math.min(BOARD_MAX, Math.max(1, count));
  let best = { cols: 1, rows: n, scale: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const scale = Math.min(w / (cols * (TICKET.w + GAP)), h / (rows * (TICKET.h + GAP)));
    if (scale > best.scale) best = { cols, rows, scale };
  }
  const { cols, rows } = best;
  // 只有一兩張時不要撐滿整面台
  const scale = Math.min(best.scale, (w * 0.6) / TICKET.w);
  const stepX = (TICKET.w + GAP) * scale;
  const stepY = (TICKET.h + GAP) * scale;
  const spots = Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? n - row * cols : cols;
    return { x: ((i % cols) - (inRow - 1) / 2) * stepX, y: ((rows - 1) / 2 - row) * stepY };
  });
  return { scale, spots };
}

/** 每張籤在台上的第幾格。抽走的格子空著；總數超過台面時改成往前補滿 */
export const boardPlaces = (total: number, slots: number[]) =>
  total <= BOARD_MAX ? slots : slots.slice(0, BOARD_MAX).map((_, i) => i);
