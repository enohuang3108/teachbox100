import { createFlights } from "@/components/coin/flights";
import { Object3D } from "three";
import { expect, it } from "vitest";

it("錢落定的那一格也要重畫，不然最後一枚會停在半路", () => {
  const flights = createFlights(false),
    coin = new Object3D();
  flights.to(coin, { x: 4, y: 2 }, 100);
  expect(flights.tick(0.06)).toBe(true);
  expect(coin.position.x).toBeLessThan(4);
  // 這一格剛好飛完：位置變了，要回報還在動
  expect(flights.tick(0.06)).toBe(true);
  expect(coin.position.x).toBe(4);
  expect(flights.tick(0.06)).toBe(false);
});
