// 抽籤島上所有寫字的面怎麼畫（2D 畫布）：three.js 版當 CanvasTexture 用，自己的引擎在主執行緒畫好傳進 worker（lib/gl/texture-feed.ts）。
// 只管畫，字型載好了由呼叫的人再畫一次。family 用 lib/canvas-font.ts 的 CANVAS_FAMILY。
import { BRAND } from "@/lib/design-tokens";
import { fitPrizeTextSize } from "@/lib/ichiban/tear";

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** 轉盤盤面的邊長 */
export const FACE = 2048;
const SLICES = ["#f2b632", "#e2583a", "#fff3dc", "#4a86c9"];
/** 四色輪流；最後一格會跟第一格撞色時改用米色 */
const sliceColor = (i: number, n: number) => (i === n - 1 && n % 4 === 1 && n > 1 ? SLICES[2] : SLICES[i % 4]);

export function paintFace(c: Ctx, labels: string[], family: string, size = FACE) {
  const half = size / 2, n = labels.length, slice = (Math.PI * 2) / Math.max(1, n);
  c.setTransform(1, 0, 0, 1, half, half);
  for (let i = 0; i < Math.max(1, n); i++) {
    c.fillStyle = sliceColor(i, n);
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, half, i * slice - Math.PI / 2, (i + 1) * slice - Math.PI / 2 + 0.002); c.fill();
  }
  // 字沿著半徑排，從外緣往中心；格子越窄字越小，長的名字先縮一點，還是放不下才截掉
  const room = half * 0.64, base = Math.min(half * 0.17, slice * half * 0.5);
  c.textBaseline = "middle";
  labels.forEach((label, i) => {
    const px = Math.max(base * 0.62, Math.min(base, room / Math.max(1, [...label].length)));
    c.font = `900 ${px}px ${family}`;
    let text = label;
    for (let chars = [...label]; chars.length > 1 && c.measureText(text).width > room; ) { chars = chars.slice(0, -1); text = chars.join("") + "…"; }
    const mid = (i + 0.5) * slice, left = mid > Math.PI;
    c.save();
    c.rotate(mid - Math.PI / 2 + (left ? Math.PI : 0));
    c.fillStyle = [SLICES[0], SLICES[2]].includes(sliceColor(i, n)) ? BRAND.ink : BRAND.paper;
    c.textAlign = left ? "left" : "right";
    c.fillText(text, (left ? -1 : 1) * half * 0.88, 0);
    c.restore();
  });
}

/** 透明底的字（骰面、木牌、攤子的招牌）：w × h 是平面在場景裡的大小，回傳畫布要多大 */
export const wordsSize = (w: number, h: number): [number, number] => [512, Math.round((512 * h) / w)];
export function paintWords(c: Ctx, w: number, h: number, text: string, color: string, family: string, max = Infinity) {
  const [width, height] = wordsSize(w, h);
  const ch = [...text], per = ch.length > 3 && w / h < 2 ? Math.ceil(ch.length / 2) : Math.max(1, ch.length), rows: string[] = [];
  for (let i = 0; i < ch.length; i += per) rows.push(ch.slice(i, i + per).join(""));
  const size = Math.min(max, (width * 0.86) / per, (height * 0.86) / Math.max(1, rows.length) / 1.1);
  c.clearRect(0, 0, width, height); c.fillStyle = color; c.font = `900 ${size}px ${family}`; c.textAlign = "center"; c.textBaseline = "middle";
  rows.forEach((row, i) => c.fillText(row, width / 2, height / 2 + (i - (rows.length - 1) / 2) * size * 1.1));
}

/** 一番賞攤子上的字與顏色：布簾、旗子的兩個字；平面大小是 6.6×1.8、1.35×1.6 */
export const STALL_SIGNS: [string, string][] = [["一番賞", "#fff3dc"], ["抽", "#e2583a"], ["籤", "#e2583a"]];

/** 扭蛋裡的紙籤：字多就折成兩三行，挑字最大的排法 */
export const PAPER: [number, number] = [1024, 640];
export function paintPaper(c: Ctx, text: string, family: string, max = 180) {
  c.setTransform(2, 0, 0, 2, 0, 0);
  const ch = [...text]; c.fillStyle = "#fffdf4"; c.fillRect(0, 0, 512, 320); c.strokeStyle = "#cb2108"; c.lineWidth = 10; c.strokeRect(22, 22, 468, 276); c.fillStyle = "#020d15"; c.textAlign = "center"; c.textBaseline = "middle";
  c.font = `900 100px ${family}`;
  const fits = [1, 2, 3].map((n) => { const per = Math.ceil(ch.length / n), rows = Array.from({ length: Math.ceil(ch.length / per) }, (_, i) => ch.slice(i * per, (i + 1) * per).join("")); return { rows, size: Math.min(max, 240 / rows.length / 1.1, 43000 / Math.max(...rows.map((r) => c.measureText(r).width), 1)) }; });
  const { rows, size } = fits.reduce((a, b) => (b.size > a.size * 1.05 ? b : a));
  c.font = `900 ${size}px ${family}`; rows.forEach((r, i) => c.fillText(r, 256, 168 + (i - (rows.length - 1) / 2) * size * 1.1));
}

/** 一番賞的籤撕開後露出來的獎項 */
export const PRIZE: [number, number] = [1536, 430];
export function paintPrize(c: Ctx, prize: { rank: string; name: string }, family: string) {
  const line = (text: string, y: number, size: number, least: number, room: number, color: string) => {
    c.font = `900 ${size}px ${family}`; const fit = fitPrizeTextSize(c.measureText(text).width, room, size, least);
    c.font = `900 ${fit}px ${family}`; c.fillStyle = color; c.fillText(text, 768, y, room);
  };
  c.clearRect(0, 0, 1536, 430); c.textAlign = "center"; c.textBaseline = "middle";
  line(prize.rank, 145, 190, 92, 1120, BRAND.red); line(prize.name, 300, 92, 48, 1260, BRAND.ink);
}
