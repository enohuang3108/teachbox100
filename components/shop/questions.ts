import { createPaymentQuestion, createShelfProducts, type Rng } from "@/lib/coin/game";
import { PRODUCTS } from "@/lib/constants/products";

/** 購物籃與斜盤放得下、還看得清楚的上限 */
export const MAX_CART = 12;
export const MAX_COINS = 40;

/** 設定頁擺的商品，由前往後挑上限內買得到的 */
const DEMO = ["milk-tea", "robot", "apple", "volleyball", "ice-cream", "croissant", "lightbulb", "bottle"];

/** 設定頁那一題固定不變，只跟著上限走；拖滑桿時攤子上的東西才不會一直跳 */
const steady = (): Rng => {
  let seed = 7;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
};
const sold = (max: number, ids?: string[]) =>
  PRODUCTS.filter(({ id, priceRange }) => priceRange[0] <= max && (!ids || ids.includes(id)));

/** 付款題；previous 是上一題的商品，有別的可選就不連續出同一樣 */
export function payQuestion(max: number, { preview = false, previous }: { preview?: boolean; previous?: string }) {
  if (preview) {
    const demo = DEMO.find((id) => sold(max, [id]).length > 0);
    return createPaymentQuestion(max, steady(), sold(max, demo ? [demo] : undefined));
  }
  const others = sold(max).filter(({ id }) => id !== previous);
  return createPaymentQuestion(max, Math.random, others.length > 0 ? others : undefined);
}

/** 購物的五格貨架；上限很低時商品可能不到五樣 */
export function shelfQuestion(max: number, preview = false) {
  if (!preview) return createShelfProducts(max);
  const demo = sold(max, DEMO);
  return createShelfProducts(max, steady(), 5, demo.length >= 5 ? demo : undefined);
}
