/** 還在機器裡的編號。收起來的模式扣掉抽過的；正在打開的那一顆不管哪種模式都不在機器裡 */
export function remainingIds(total: number, picked: readonly number[], current: number | null, putBack: boolean): number[] {
  const out = new Set(putBack ? [] : picked);
  if (current !== null) out.add(current);
  return Array.from({ length: total }, (_, id) => id).filter((id) => !out.has(id));
}
