import { describe, expect, it } from "vitest";
import { packMoney } from "@/components/coin/money3d";
import { balanceTilt } from "./balance";
import { CLOTH, PAN, PAN_LIMIT, TRAY, TRAY_LIMIT, type Board } from "./boards";
import { availableCoinsFor, sumValues } from "./game";
import { createChangeTask, exchangeTargets, fewestCoins, payWith, pickExchangeTarget } from "./questions";

const values = (coins: { value: number }[]) => coins.map((coin) => coin.value);

describe("天平的傾斜", () => {
  it("一樣多就水平，不夠往左沉、太多往右沉", () => {
    expect(balanceTilt(10, 10)).toBe(0);
    expect(balanceTilt(10, 5)).toBeLessThan(0);
    expect(balanceTilt(10, 15)).toBeGreaterThan(0);
  });

  it("差得越多歪得越多，差一元也看得出來，再多也有上限", () => {
    expect(balanceTilt(50, 0)).toBeLessThan(balanceTilt(50, 40));
    expect(balanceTilt(2000, 1999)).toBeLessThanOrEqual(-2);
    expect(balanceTilt(10, 5000)).toBe(-balanceTilt(10, 0));
  });
});

describe("等值換算的出題", () => {
  it("最小的面額換不出別的錢，不拿來出題", () => {
    expect(values(exchangeTargets(availableCoinsFor([1, 5, 10, 50])))).toEqual([5, 10, 50]);
  });

  it("比它小的錢湊不出來也不出：只有 200 和 500 時沒有得換，全部放回來", () => {
    expect(values(exchangeTargets(availableCoinsFor([100, 200, 500])))).toEqual([200, 500]);
    expect(values(exchangeTargets(availableCoinsFor([200, 500])))).toEqual([200, 500]);
  });

  it("要換的枚數天平放不下也不出：50 元不能只用 1 元換，2000 元用 20 張 100 可以", () => {
    expect(values(exchangeTargets(availableCoinsFor([1, 5, 50])))).toEqual([5, 50]);
    expect(values(exchangeTargets(availableCoinsFor([1, 10, 500])))).toEqual([10]);
    expect(values(exchangeTargets(availableCoinsFor([100, 2000])))).toEqual([2000]);
    // 沒有一題換得出來就全部放回來，放同一枚也算一樣多
    expect(values(exchangeTargets(availableCoinsFor([1, 50])))).toEqual([1, 50]);
  });

  it("換一題會換成別的錢；只剩一種可以出就重複", () => {
    const coins = availableCoinsFor([1, 5, 10]);
    for (const roll of [0, 0.5, 0.99]) expect(pickExchangeTarget(coins, coins[1], () => roll).value).toBe(10);
    const two = availableCoinsFor([1, 5]);
    expect(pickExchangeTarget(two, two[1], () => 0).value).toBe(5);
  });
});

describe("設定頁的示範", () => {
  it("用最少枚湊出一樣多，大的排前面", () => {
    expect(fewestCoins(5, [1])).toEqual([1, 1, 1, 1, 1]);
    expect(fewestCoins(13, [1, 5, 10, 50, 100])).toEqual([10, 1, 1, 1]);
    expect(fewestCoins(500, [100, 200])).toEqual([200, 200, 100]);
  });

  it("湊不出來就空著", () => {
    expect(fewestCoins(500, [200])).toEqual([]);
  });

  it("超過放得下的枚數也空著", () => {
    expect(fewestCoins(20, [1], 20)).toHaveLength(20);
    expect(fewestCoins(50, [1], 20)).toEqual([]);
  });
});

describe("放滿了還認得出是什麼錢", () => {
  /** 最小那枚硬幣的直徑（場景單位） */
  const smallest = (money: number[], board: Board) =>
    Math.min(...packMoney(money, ...board.area, board).flatMap(({ w }, i) => (money[i] < 100 ? w : [])));
  const same = (count: number) => [1, 5, 10, 50].map((value) => Array<number>(count).fill(value));

  // 1440×810 時最遠那一行，一個場景單位：天平約 43px、木盤約 69px、野餐布約 42px
  it("天平與木盤放滿同一種硬幣，直徑至少 60px", () => {
    for (const money of same(PAN_LIMIT)) expect(smallest(money, PAN.wide) * 43).toBeGreaterThan(60);
    for (const money of same(TRAY_LIMIT)) expect(smallest(money, TRAY.wide) * 69).toBeGreaterThan(60);
  });

  it("跟鈔票混著放也一樣：先縮鈔票，硬幣留在 60px 以上", () => {
    const of = (count: number, value: number) => Array<number>(count).fill(value);
    const hands = [
      // 1000 元的一種換法，剛好 20 枚
      [...of(9, 100), ...of(9, 10), ...of(2, 5)],
      [...of(4, 100), ...of(9, 10), ...of(7, 1)],
      [...of(19, 100), 1],
      [...of(10, 100), ...of(10, 1)],
    ];
    for (const money of hands) {
      expect(smallest(money, PAN.wide) * 43).toBeGreaterThan(60);
      expect(smallest(money, TRAY.wide) * 69).toBeGreaterThan(60);
      expect(smallest(money, CLOTH.wide) * 42).toBeGreaterThan(60);
    }
    expect(smallest([...of(TRAY_LIMIT - 1, 100), 1], TRAY.wide) * 69).toBeGreaterThan(60);
  });

  it("每一枚都在盤子裡，沒有疊在一起", () => {
    const hands = [
      [1000, 100, 50, 50, 10, 10, 10, 5, 1, 1, 1, 1],
      [...Array<number>(9).fill(100), ...Array<number>(9).fill(10), 5, 5],
      [...Array<number>(19).fill(100), 1],
    ];
    for (const board of [PAN.wide, PAN.tall, TRAY.wide, TRAY.tall, CLOTH.wide, CLOTH.tall]) {
      for (const money of hands) {
        const spots = packMoney(money, ...board.area, board);
        for (const [i, a] of spots.entries()) {
          expect(Math.abs(a.x) + a.w / 2).toBeLessThanOrEqual(board.area[0] / 2 + 1e-9);
          expect(Math.abs(a.y) + a.h / 2).toBeLessThanOrEqual(board.area[1] / 2 + 1e-9);
          for (const b of spots.slice(i + 1))
            expect(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2).toBe(true);
        }
      }
    }
  });
});

describe("找零的出題", () => {
  it("客人拿出來的錢加起來就是付的金額", () => {
    expect(payWith(50)).toEqual([50]);
    expect(payWith(1700)).toEqual([1000, 500, 100, 100]);
    for (const amount of [100, 300, 900, 2000])
      expect(sumValues(payWith(amount).map((value) => ({ value })))).toBe(amount);
  });

  it("每一題都有錢要找，售價至少一元", () => {
    for (const max of [10, 50, 100, 300, 2000]) {
      for (const roll of [0, 0.33, 0.5, 0.999999]) {
        const task = createChangeTask(max, () => roll);
        expect(task.change).toBeGreaterThan(0);
        expect(task.price).toBeGreaterThan(0);
        expect(task.paid - task.price).toBe(task.change);
      }
    }
  });
});
