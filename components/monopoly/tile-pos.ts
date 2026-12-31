/** 34 格沿 12×7 方框邊緣排列（1-indexed row/col）。起點(0)在左上角，順時針。 */
export function tilePos(i: number): { row: number; col: number } {
  if (i <= 11) return { row: 1, col: i + 1 }; // 上排 0..11（第 1..12 欄）
  if (i <= 17) return { row: i - 10, col: 12 }; // 右排 12..17（第 2..7 列）
  if (i <= 28) return { row: 7, col: 29 - i }; // 下排 18..28（第 11..1 欄）
  return { row: 35 - i, col: 1 }; // 左排 29..33（第 6..2 列）
}
