import type { ShelfProduct } from "@/lib/coin/game";

export interface CartItem {
  key: number;
  product: ShelfProduct;
}

/** 疊在場景上的透明按鈕：平常看不見，鍵盤走到時要有清楚的框 */
export const SPOT = "touch-manipulation focus-visible:outline-4 focus-visible:outline-ink";

export const slotLabel = ({ name, currentPrice }: ShelfProduct) => `選擇商品：${name}，價格 ${currentPrice} 元`;
