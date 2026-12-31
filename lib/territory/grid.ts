// 棋盤排成幾乘幾：只有算術，不帶題庫。自己引擎的啟動程式（components/territory-lite/unit.ts，放在 <head>）也用，別 import 大東西。

/**
 * 棋盤總格數，由這局能出的題數決定。
 *
 * 一局分兩段：搶中立格（每題平均暈開約 2 格，要 N/2 題），
 * 再互吃到一隊吃光（實力相近時像亂走，淨吃 N/2 格約要 (N/4)² 題）。
 * 兩段加起來抓題數的 7 成，留 3 成讓打不完的局用格數收尾：
 * N/2 + (N/4)² = 0.7Q → N = 4(√(0.7Q + 1) − 1)
 */
export function cellCount(questions: number): number {
  return Math.max(6, Math.round(4 * (Math.sqrt(0.7 * questions + 1) - 1)));
}

/** 場地大小：自動照題數算，其他是固定的目標格數；排成幾乘幾照螢幕比例挑，設定畫面直接顯示結果 */
export const BOARD_SIZES = {
  auto: { label: "自動", cells: null },
  small: { label: "小", cells: 12 },
  medium: { label: "中", cells: 20 },
  large: { label: "大", cells: 35 },
} as const;
export type BoardSize = keyof typeof BOARD_SIZES;

export function boardCells(size: BoardSize, questions: number): number {
  // 題庫常有上百題：自動不會排得比「中」還大，一節課才打得完；想要更大自己選「大」
  return BOARD_SIZES[size].cells ?? Math.min(cellCount(questions), BOARD_SIZES.medium.cells);
}

/**
 * 棋盤能用的那塊大概多寬（寬 / 高）：下緣是兩隊的題目框，橫的螢幕剩下寬寬一條，直的螢幕接近正方形。
 * 用螢幕比例算，中途切全螢幕不會重排
 */
export function boardAspect(): number {
  const screen = typeof window === "undefined" ? 16 / 9 : window.screen.width / window.screen.height;
  return screen < 1 ? 1 : screen * 1.5;
}

/**
 * 棋盤鋪滿空著的那塊（寬 / 高 = aspect），所以能選的只有行列數：
 * 格數不少於 n、最多多 25%，行列都至少 3（5×2 那種長條像走廊，兩隊一下就撞上），
 * 在這個範圍裡挑格子最接近正方形的；一樣方就挑格數少的
 */
export function gridFor(n: number, aspect: number) {
  const max = Math.max(9, Math.floor(n * 1.25));
  let best = { cols: 3, rows: 3, off: Infinity, cells: 9 };
  for (let rows = 3; rows * 3 <= max; rows++) {
    for (let cols = 3; cols * rows <= max; cols++) {
      const cells = cols * rows;
      if (cells < n) continue;
      // 格子寬高比 = (aspect / cols) / (1 / rows)；取 log 讓扁 2 倍跟長 2 倍一樣差
      const off = Math.abs(Math.log((aspect * rows) / cols));
      if (off < best.off - 1e-9 || (Math.abs(off - best.off) < 1e-9 && cells < best.cells)) {
        best = { cols, rows, off, cells };
      }
    }
  }
  return { cols: best.cols, rows: best.rows };
}
