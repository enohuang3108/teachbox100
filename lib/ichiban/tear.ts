export const TEAR_REVEAL_THRESHOLD = 0.62;
export const TEAR_SOUND_SEGMENTS = 14;
const SILENT_START_SEGMENTS = 1;
const SILENT_END_SEGMENTS = 2;

export type TearResult = "closed" | "revealed";

export function tearProgress(startX: number, currentX: number, travel: number): number {
  if (travel <= 0) return 0;
  return Math.min(1, Math.max(0, (currentX - startX) / travel));
}

export function prizeRevealProgress(progress: number): number {
  return Math.min(1, Math.max(0, progress));
}

/** 封條撕開 k 成時，每一段變形各佔多少：寫進 weights（幾段就多長），相鄰兩段之間慢慢換過去 */
export function peelWeights(k: number, weights: number[]) {
  const n = weights.length, at = prizeRevealProgress(k) * n;
  weights.fill(0);
  if (at <= 1) { weights[0] = at; return weights; }
  const low = Math.min(n - 1, Math.floor(at) - 1), rest = at - Math.floor(at);
  weights[low] = 1 - rest;
  if (low < n - 1) weights[low + 1] = rest;
  return weights;
}

/** 將撕開距離均分為固定格數，音效判斷不受螢幕／票券寬度影響。 */
export function tearSoundSegment(progress: number): number {
  return Math.floor(prizeRevealProgress(progress) * TEAR_SOUND_SEGMENTS);
}

export function shouldPlayTearTick(segment: number): boolean {
  return (
    segment > SILENT_START_SEGMENTS &&
    segment <= TEAR_SOUND_SEGMENTS - SILENT_END_SEGMENTS
  );
}

export function fitPrizeTextSize(
  measuredWidth: number,
  availableWidth: number,
  preferredSize: number,
  minimumSize: number,
): number {
  if (measuredWidth <= 0 || availableWidth <= 0) return preferredSize;
  const fittedSize = Math.floor(preferredSize * (availableWidth / measuredWidth));
  return Math.min(preferredSize, Math.max(minimumSize, fittedSize));
}

export function finishTear(progress: number): TearResult {
  return progress >= TEAR_REVEAL_THRESHOLD ? "revealed" : "closed";
}
