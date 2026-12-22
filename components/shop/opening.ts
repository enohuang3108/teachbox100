import { AVAILABLE_COINS } from "@/lib/constants/game";
import { payQuestion, shelfQuestion } from "./questions";

/** 商品單價上限的預設值 */
export const DEFAULT_MAX = 300;
const VALUES = AVAILABLE_COINS.map(({ value }) => value);

/** 付款頁一打開的樣子（預設的金額上限、設定頁那一題）：3D 在頁面接上之前先照這個擺 */
export function payOpening(tall: boolean) {
  const { product, price } = payQuestion(DEFAULT_MAX, { preview: true });
  return { id: product.id, price, coins: [], wallet: VALUES.filter((value) => value <= DEFAULT_MAX), tall };
}
/** 購物頁一打開的樣子：貨架擺好五樣，籃子是空的 */
export function buyOpening(tall: boolean) {
  return { shelf: shelfQuestion(DEFAULT_MAX, true).map(({ id, currentPrice }) => ({ id, price: currentPrice })), cart: [], total: 0, coins: [], wallet: VALUES, tall };
}
