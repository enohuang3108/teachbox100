import { availableCoinsFor, sumValues } from "@/lib/coin/game";
import { PAN_LIMIT } from "@/lib/coin/boards";
import { createChangeTask, exchangeTargets, fewestCoins, payWith } from "@/lib/coin/questions";

// 找零、等值換算、計算金錢三頁一打開的樣子：3D 在頁面接上之前先照這個擺，頁面的預設值也從這裡拿

/** 示範用的錢：先擺好答案，按開始才清空。編號用負的，跟學生放的分開 */
export const example = (values: number[]) => values.map((value, i) => ({ id: -1 - i, value, name: `${value}元` }));

export const DRAWER = availableCoinsFor([1, 5, 10, 50, 100]);
export const DRAWER_VALUES = DRAWER.map((coin) => coin.value);
/** 找零的設定頁擺的那一題；上限調到比它低就照上限出 */
export const CHANGE_DEMO: ReturnType<typeof createChangeTask> = { price: 37, paid: 50, change: 13, money: payWith(50) };
export function changeOpening(tall: boolean) {
  const { price, money, change } = CHANGE_DEMO;
  return { price, money, coins: example(fewestCoins(change, DRAWER_VALUES)), drawer: DRAWER_VALUES, tall };
}

export const EXCHANGE_COINS = [1, 5, 10, 50];
/** 等值換算的設定頁擺最小的一題，一眼看得懂在換什麼 */
export const exchangeDemo = (coins: number[]) => exchangeTargets(availableCoinsFor(coins))[0];
export const exchangeExample = (target: number, values: number[]) => example(fewestCoins(target, values.filter((value) => value < target), PAN_LIMIT));
export function equivalentOpening(tall: boolean) {
  const { value: target } = exchangeDemo(EXCHANGE_COINS), wallet = availableCoinsFor(EXCHANGE_COINS).map(({ value }) => value);
  return { target, coins: exchangeExample(target, wallet), wallet, tall };
}

export const VALUE_COINS = [1, 5, 10, 50, 100, 500, 1000];
export const VALUE_MAX = 300;
/** 計算金錢的設定頁擺一堆不同的錢；用不到這幾種就回空的 */
export function valueDemo(enabled: number[], max: number) {
  const demo = availableCoinsFor([10, 5, 50, 1, 100].filter((value) => enabled.includes(value)));
  return demo.length >= 3 && sumValues(demo) <= max ? demo : [];
}
export function valueOpening(tall: boolean) {
  return { coins: valueDemo(VALUE_COINS, VALUE_MAX).map(({ value }) => value), wallet: VALUE_COINS, tall };
}
