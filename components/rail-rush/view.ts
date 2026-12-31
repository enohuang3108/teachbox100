// 跟 three 分開：畫面上的按鈕格也要用，不能把 3D 拉進 SSR
import { COLS, ROWS, boardOf, type Cell } from "@/lib/rail-rush/game";

/** 鏡頭往下看（ELEVATION）再偏一個角度（AZIMUTH），棋盤斜斜的、右邊比較高 */
export const ELEVATION = 0.93;
export const AZIMUTH = -0.17;
export const HALF_W = 9.9;
export const HALF_H = 5.35;
/** 鏡頭看的點往後挪一點，上排的樹和屋頂才不會被切到 */
export const CENTER_Z = -0.35;
export const VIEW_ASPECT = HALF_W / HALF_H;

const cos = Math.cos(AZIMUTH);
const sin = Math.sin(AZIMUTH);
const tilt = Math.sin(ELEVATION);
/** 一格是地圖框寬度的幾 cqw */
const UNIT = 100 / (2 * HALF_W);

/**
 * 正交鏡頭下地面是仿射投影：按鈕排成方正的格子，再整片用同一個矩陣斜過去，就跟 3D 的棋盤重合。
 */
export const gridStyle = {
  width: `${COLS * UNIT}cqw`,
  height: `${ROWS * UNIT}cqw`,
  left: `calc(50% - ${(COLS * UNIT) / 2}cqw)`,
  top: `calc(50% - ${(ROWS * UNIT) / 2}cqw)`,
  transform: `translate(${CENTER_Z * sin * UNIT}cqw, ${-CENTER_Z * tilt * cos * UNIT}cqw) matrix(${cos}, ${tilt * sin}, ${-sin}, ${tilt * cos}, 0, 0)`,
};

/** 格子在（還沒斜過去的）方格裡的位置 */
export const cellRect = ({ x, y }: Cell) => ({
  left: `${(x * 100) / COLS}%`,
  top: `${(y * 100) / ROWS}%`,
  width: `${100 / COLS}%`,
  height: `${100 / ROWS}%`,
});

/** 格子中心離地圖框正中央多遠；unit 是一格的像素。平板拖著看地圖時用來對準某一格 */
export const cellOffset = ({ x, y }: Cell, unit: number) => {
  const gx = (x - (COLS - 1) / 2) * unit, gy = (y - (ROWS - 1) / 2) * unit;
  return { x: cos * gx - sin * gy, y: tilt * (sin * gx + cos * gy) };
};

/** 地圖框在外面那層 `@container` 裡的大小與位置：場地小的關卡拉近，場地中央對準畫面中央 */
export function mapStyle(stage: number) {
  const { cols, rows, top } = boardOf(stage);
  const zoom = Math.min(COLS / cols, ROWS / rows + 0.12);
  const middle = cellOffset({ x: (cols - 1) / 2, y: top + (rows - 1) / 2 }, 1 / (2 * HALF_W));
  const width = `min(100cqw, 100cqh * ${VIEW_ASPECT}) * ${zoom}`;
  return {
    width: `calc(${width})`,
    aspectRatio: VIEW_ASPECT,
    left: `calc(50% - ${width} * ${0.5 + middle.x})`,
    top: `calc(50% - ${width} * ${0.5 / VIEW_ASPECT + middle.y})`,
  };
}

/** 某一格上方 up 格高的地方，在地圖框裡的位置：不跟著棋盤斜的東西（泡泡）用 */
export function pointStyle(cell: Cell, up = 0) {
  const { x, y } = cellOffset(cell, UNIT);
  return {
    left: `calc(50% + ${x + CENTER_Z * sin * UNIT}cqw)`,
    top: `calc(50% + ${y - (CENTER_Z * tilt * cos + up * Math.cos(ELEVATION)) * UNIT}cqw)`,
  };
}

/** 運鏡：準備畫面 → 遊戲 → 進站或出事 */
export type Scene = "ready" | "play" | "arrive" | "crash";
/** 出事運鏡多長、第幾毫秒出軌或撞上。改了要重做 rail-crash.mp3 */
export const CRASH_MS = 5800;
export const IMPACT_MS = 1500;
/** 接上終點後火車一口氣開進站要多久；停妥後再停留一下才顯示結果 */
export const arriveMs = (cells: number) => Math.min(8500, 4500 + cells * 280);
export const ARRIVED_HOLD_MS = 1600;

/** 地圖按鈕格在畫布裡的位置。手機的設定頁整塊藏著時是 null，按開始露出來會再量一次 */
export function playRect(map: HTMLDivElement | null) {
  const area = map?.offsetParent as HTMLElement | null | undefined;
  // offset 系列不受全螢幕縮放影響
  return map && area ? { left: map.offsetLeft + area.offsetLeft, top: map.offsetTop + area.offsetTop, width: map.offsetWidth } : null;
}
