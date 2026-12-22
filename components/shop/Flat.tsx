"use client";

import { CoinTray, type PlacedCoin } from "@/components/practice/Money";
import type { Product } from "@/lib/constants/products";
import type { ShelfProduct } from "@/lib/coin/game";
import { cn } from "@/lib/utils";
import { slotLabel, type CartItem } from "./labels";

// 畫不出 3D 時換上場的平面版：商品是一塊顏色加名稱與價格，玩法一樣完整
const BLOCKS = ["bg-brand-yellow/40", "bg-brand-red/25", "bg-brand-green/30", "bg-brand-blue/25", "bg-secondary"];
const TILE = "text-ink border-border flex min-w-0 flex-col items-center justify-center rounded-2xl border-2 p-[0.4em] text-center leading-snug font-bold";

const Tray = ({ coins, onTakeCoin }: { coins: PlacedCoin[]; onTakeCoin: (coin: PlacedCoin) => void }) => (
  <CoinTray coins={coins} onRemove={onTakeCoin} label="付錢的托盤" empty="點錢包裡的錢，放到這裡" className="size-full min-h-0" />
);

export function FlatPay({
  product,
  price,
  coins,
  onTakeCoin,
}: {
  product: Product;
  price: number;
  coins: PlacedCoin[];
  onTakeCoin: (coin: PlacedCoin) => void;
}) {
  return (
    <div className="mx-auto grid size-full max-w-6xl grid-rows-[auto_minmax(0,1fr)] gap-3 @2xl:grid-cols-[1fr_1.4fr] @2xl:grid-rows-1">
      <div className={cn(TILE, BLOCKS[0], "text-[clamp(1.5rem,min(5cqw,9cqh),4rem)]")}>
        <span>{product.name}</span>
        <span className="tabular-nums">{price} 元</span>
      </div>
      <Tray coins={coins} onTakeCoin={onTakeCoin} />
    </div>
  );
}

export function FlatBuy({
  shelf,
  cart,
  total,
  coins,
  onAdd,
  onTakeOut,
  onTakeCoin,
}: {
  shelf: ShelfProduct[];
  cart: CartItem[];
  total: number;
  coins: PlacedCoin[];
  onAdd: (product: ShelfProduct) => void;
  onTakeOut: (item: CartItem) => void;
  onTakeCoin: (coin: PlacedCoin) => void;
}) {
  return (
    <div className="mx-auto grid size-full max-w-6xl grid-rows-[auto_minmax(0,1fr)] gap-3 text-[clamp(1rem,min(2.6cqw,4.4cqh),1.8rem)]">
      <div className="grid auto-cols-fr grid-flow-col gap-2">
        {shelf.map((product, i) => (
          <button
            key={product.id}
            type="button"
            aria-label={slotLabel(product)}
            onClick={() => onAdd(product)}
            draggable
            onDragStart={(event) => event.dataTransfer.setData("text/plain", String(i))}
            className={cn(TILE, BLOCKS[i % BLOCKS.length], "duration-press min-h-[4.6em] cursor-pointer touch-manipulation transition-transform ease-out active:scale-[0.97]")}
          >
            <span>{product.name}</span>
            <span className="tabular-nums">{product.currentPrice} 元</span>
          </button>
        ))}
      </div>
      <div className="grid min-h-0 grid-cols-2 gap-3">
        <section
          aria-label="購物車放置區域"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            const product = shelf[Number(event.dataTransfer.getData("text/plain") || -1)];
            if (product) onAdd(product);
          }}
          className="border-border bg-card flex min-h-0 flex-col gap-2 rounded-2xl border-2 p-3"
        >
          <p className="text-ink font-bold">
            <span>總金額</span> <span className="tabular-nums">{total} 元</span>
          </p>
          <div className="flex min-h-0 flex-1 flex-wrap content-start gap-1.5 overflow-hidden">
            {cart.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-label={`拿出 ${item.product.name}`}
                onClick={() => onTakeOut(item)}
                className="bg-secondary text-ink min-h-11 cursor-pointer rounded-xl px-3 text-[0.8em] font-bold"
              >
                {item.product.name}
              </button>
            ))}
          </div>
        </section>
        <Tray coins={coins} onTakeCoin={onTakeCoin} />
      </div>
    </div>
  );
}
