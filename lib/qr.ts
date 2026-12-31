/** QR code 的格子；row、col 從 0 起算（qrcode 套件的 create().modules） */
export interface Modules {
  size: number;
  get(row: number, col: number): number;
}

/**
 * 圓角到這裡為止，再圓就有掃描器認不得：跟方角的一起縮小、模糊、歪斜、調暗，用 macOS Vision 與 OpenCV 比過
 * （2026-12-29，368px 都是全過；三個角的外框圓到 1.2 格以上，OpenCV 就開始掃不到）。要改先重比。
 */
const DOT = 0.35;
const EYE = [0.8, 0.3, 0.3];
/** 四周留白的格數 */
const QUIET = 2;

/** 一個圓角矩形；四個角各自的半徑：左上、右上、右下、左下 */
function box(x: number, y: number, size: number, [tl, tr, br, bl]: number[]) {
  const arc = (r: number, dx: number, dy: number) => (r ? `a${r} ${r} 0 0 1 ${dx} ${dy}` : "");
  return `M${x + tl} ${y}H${x + size - tr}${arc(tr, tr, tr)}V${y + size - br}${arc(br, -br, br)}H${x + bl}${arc(bl, -bl, -bl)}V${y + tl}${arc(tl, tl, -tl)}z`;
}

/** 黑色的部分有圓角的 QR code：連在一起的格子連成一塊，只圓外側的角 */
export function qrSvg(modules: Modules, dark: string) {
  const n = modules.size;
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && !!modules.get(y, x);
  const eyes = [[0, 0], [n - 7, 0], [0, n - 7]];
  const inEye = (x: number, y: number) => eyes.some(([ex, ey]) => x >= ex && x < ex + 7 && y >= ey && y < ey + 7);
  let dots = "";
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (!on(x, y) || inEye(x, y)) continue;
      const [up, right, down, left] = [on(x, y - 1), on(x + 1, y), on(x, y + 1), on(x - 1, y)];
      dots += box(x, y, 1, [up || left, up || right, down || right, down || left].map((joined) => (joined ? 0 : DOT)));
    }
  const frames = eyes.map(([x, y]) => EYE.map((r, i) => box(x + i, y + i, 7 - i * 2, [r, r, r, r])).join("")).join("");
  const side = n + QUIET * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="${-QUIET} ${-QUIET} ${side} ${side}"><path fill="#fff" d="M${-QUIET} ${-QUIET}h${side}v${side}h${-side}z"/><path fill="${dark}" d="${dots}"/><path fill="${dark}" fill-rule="evenodd" d="${frames}"/></svg>`;
}
