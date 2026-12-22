"use client";

import type { PlacedCoin } from "@/components/practice/Money";
import World, { type WorldProps } from "@/components/practice/World";
import { AVAILABLE_COINS } from "@/lib/constants/game";
import type { ShelfProduct } from "@/lib/coin/game";
import { cn } from "@/lib/utils";
import { useCallback, useMemo, useRef, type PointerEvent } from "react";
import { SPOT, slotLabel, type CartItem } from "./labels";
import { coinSpots } from "./PayWorld";
import { buyPlace } from "./place";
import { useTall } from "./useTall";

export interface BuyView {
  shelf: ShelfProduct[];
  cart: CartItem[];
  total: number;
  coins: PlacedCoin[];
}

/** 移動超過這麼多才算拖，不然是點 */
const DRAG_PX = 8;

/** 購物：架上的商品點一下或拖到籃子裡，籃內的商品點一下拿出來 */
export default function BuyWorld({
  view,
  locked,
  onAdd,
  onTakeOut,
  onTakeCoin,
  ...props
}: Omit<WorldProps, "spots"> & {
  view: BuyView;
  locked: boolean;
  onAdd: (product: ShelfProduct) => void;
  onTakeOut: (item: CartItem) => void;
  onTakeCoin: (coin: PlacedCoin) => void;
}) {
  const { shelf, cart, total, coins } = view;
  const playing = props.shot === "play";
  const [box, tall] = useTall(props.insets);
  const shop = useRef<ReturnType<typeof buyPlace>>(null);
  const place = useCallback((ctx: never) => (shop.current = buyPlace(ctx)), []);
  const state = useMemo(
    () => ({
      shelf: shelf.map(({ id, currentPrice }) => ({ id, price: currentPrice })),
      cart: cart.map(({ key, product }) => ({ key, id: product.id })),
      total,
      coins,
      wallet: AVAILABLE_COINS.map(({ value }) => value),
      tall,
    }),
    [shelf, cart, total, coins, tall],
  );

  const basket = useRef<HTMLElement>(null);
  const drag = useRef<{ i: number; x: number; y: number; on: boolean } | null>(null);
  // 拖完放手時瀏覽器還會補一次 click，要吃掉
  const dragged = useRef(false);
  const slotOf = (event: PointerEvent) => {
    const label = (event.target as Element).closest("button")?.getAttribute("aria-label");
    return label ? shelf.findIndex((product) => slotLabel(product) === label) : -1;
  };
  const finish = (inside: boolean) => {
    const held = drag.current;
    drag.current = null;
    if (!held?.on) return;
    dragged.current = true;
    window.setTimeout(() => (dragged.current = false), 0);
    shop.current?.release(held.i, inside);
    if (inside) onAdd(shelf[held.i]);
  };

  return (
    <div
      ref={box}
      className="absolute inset-0"
      onPointerDown={(event) => {
        const i = locked || !playing || event.button !== 0 ? -1 : slotOf(event);
        drag.current = i < 0 ? null : { i, x: event.clientX, y: event.clientY, on: false };
      }}
      onPointerMove={(event) => {
        const held = drag.current;
        if (!held) {
          if (playing && event.pointerType === "mouse") shop.current?.hover(locked ? -1 : slotOf(event));
          return;
        }
        if (!held.on) {
          if (Math.hypot(event.clientX - held.x, event.clientY - held.y) < DRAG_PX) return;
          held.on = true;
          event.currentTarget.setPointerCapture(event.pointerId);
        }
        const area = event.currentTarget.getBoundingClientRect();
        shop.current?.drag(
          held.i,
          ((event.clientX - area.left) / area.width) * 2 - 1,
          1 - ((event.clientY - area.top) / area.height) * 2,
        );
      }}
      onPointerUp={(event) => {
        const area = basket.current?.getBoundingClientRect();
        finish(
          !!area &&
            event.clientX > area.left && event.clientX < area.right &&
            event.clientY > area.top && event.clientY < area.bottom,
        );
      }}
      onPointerCancel={() => finish(false)}
      onPointerLeave={() => shop.current?.hover(-1)}
      onClickCapture={(event) => {
        if (dragged.current) event.stopPropagation();
      }}
    >
      <World
        {...props}
        place={place}
        state={state}
        spots={[
          ...(playing
            ? shelf.map((product, i) => ({
                key: `slot:${i}`,
                label: slotLabel(product),
                onPress: () => onAdd(product),
                disabled: locked,
                className: cn(SPOT, "cursor-grab touch-none active:cursor-grabbing"),
              }))
            : []),
          ...coinSpots(props.shot, coins, locked, onTakeCoin),
        ]}
      />
      {playing && (
        <section
          ref={(element) => {
            basket.current = element;
            shop.current?.track("cart", element);
          }}
          aria-label="購物車放置區域"
          className="absolute"
        >
          <p className="sr-only">
            <span>總金額</span> <span>{total} 元</span>
          </p>
          {cart.map((item) => (
            <div key={item.key} ref={(element) => shop.current?.track(`item:${item.key}`, element)} className="absolute">
              <h3 className="sr-only">{item.product.name}</h3>
              <button
                type="button"
                aria-label={`拿出 ${item.product.name}`}
                disabled={locked}
                onClick={() => onTakeOut(item)}
                className={cn(SPOT, "block size-full cursor-pointer rounded-xl")}
              />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
