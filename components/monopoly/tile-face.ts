// 格子的面與棋子的頭像：畫在 2D 畫布上當貼圖。three.js 版在主執行緒、自己的引擎在 worker（OffscreenCanvas）畫同一份。
import { BRAND } from "@/lib/design-tokens";
import { linear } from "@/lib/gl/toon-color";
import { BOARD } from "@/lib/monopoly/board";
import type { Tile } from "@/lib/monopoly/types";
import { isProperty } from "@/lib/monopoly/types";

type Paint = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
/** 一格的畫布邊長、頭像的畫布邊長 */
export const FACE = 320, PORTRAIT = 256;
export const PAPER = "#fffdf6";
/** 畫格子會用到的字 */
export const GLYPHS = BOARD.map((t) => t.name).join("") + "售過路費$,0123456789";

/** 還沒畫字與圖之前的底色 */
export const faceColor = (tile: Tile) => (tile.type === "chance" ? BRAND.blue : tile.type === "fate" ? BRAND.red : PAPER);
/** 格子那塊木頭的顏色：買下的地是地主的顏色 */
export const blockColor = (tile: Tile, owner: string | null) => owner ?? (tile.type === "chance" ? BRAND.blue : tile.type === "fate" ? BRAND.red : "#e6d3a8");

function fitText(c: Paint, family: string, text: string, y: number, max: number, weight: number, color: string) {
  c.font = `${weight} ${max}px ${family}`;
  const size = Math.min(max, (max * (FACE - 22)) / c.measureText(text).width);
  c.font = `${weight} ${size}px ${family}`; c.fillStyle = color; c.fillText(text, FACE / 2, y);
}
/** family 是 null 就先不寫字（字型還沒到） */
export function paintTile(c: Paint, tile: Tile, image: CanvasImageSource | null, owner: string | null, level: number, family: string | null) {
  const card = tile.type === "chance" || tile.type === "fate", land = isProperty(tile);
  c.fillStyle = faceColor(tile); c.fillRect(0, 0, FACE, FACE);
  c.textAlign = "center"; c.textBaseline = "middle";
  const named = tile.type !== "start", top = named ? 72 : 12, bottom = land ? 62 : 10, size = Math.min(FACE - 20, FACE - top - bottom);
  if (image) c.drawImage(image, (FACE - size) / 2, top, size, size);
  if (named && family) fitText(c, family, tile.name, 44, 56, 900, card ? PAPER : BRAND.ink);
  if (!land) return;
  if (owner) {
    c.fillStyle = owner; c.fillRect(0, FACE - 60, FACE, 60); c.strokeStyle = owner; c.lineWidth = 20; c.strokeRect(0, 0, FACE, FACE);
    const [r, g, b] = linear(owner), light = 0.21 * r + 0.72 * g + 0.07 * b > 0.3;
    if (family) fitText(c, family, `過路費 $${tile.toll[Math.min(level, tile.toll.length - 1)].toLocaleString()}`, FACE - 31, 46, 900, light ? BRAND.ink : PAPER);
  } else if (family) fitText(c, family, `售 $${tile.price.toLocaleString()}`, FACE - 32, 48, 700, "#5a6068");
}
/** 棋子立牌上的頭像 */
export function paintPortrait(c: Paint, image: CanvasImageSource | null) {
  c.fillStyle = PAPER; c.fillRect(0, 0, PORTRAIT, PORTRAIT);
  if (image) c.drawImage(image, 22, 22, 212, 212);
}
