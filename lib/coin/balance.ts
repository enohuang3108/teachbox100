/** 差一塊錢也要看得出歪，差太多就停在這個角度 */
const MIN = 2;
const MAX = 9;

/** 天平橫桿的角度（度）：右盤太輕是負的（左邊沉下去），太重是正的，一樣重就水平。 */
export function balanceTilt(target: number, placed: number): number {
  if (target === placed) return 0;
  const off = Math.min(1, Math.abs(placed - target) / target);
  return Math.sign(placed - target) * (MIN + (MAX - MIN) * off);
}
