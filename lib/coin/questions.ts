import type { Coin } from "@/lib/types/types";
import { PAN_LIMIT } from "./boards";
import { createChangeQuestion, type Rng } from "./game";

/**
 * 用這些面額（可以重複拿）湊出這個金額，枚數最少的那一種；湊不出來或超過 limit 枚就是空的。
 * 設定頁拿它擺一組正確答案當示範。
 */
export function fewestCoins(amount: number, values: number[], limit = Infinity): number[] {
  /** count[n]：湊出 n 元最少幾枚；last[n]：那一種的最後一枚 */
  const count = [0],
    last = [0];
  for (let n = 1; n <= amount; n++) {
    count[n] = Infinity;
    for (const value of values) {
      if (value <= n && count[n - value] + 1 < count[n]) [count[n], last[n]] = [count[n - value] + 1, value];
    }
  }
  if (count[amount] > limit || count[amount] === Infinity) return [];
  const coins: number[] = [];
  for (let rest = amount; rest > 0; rest -= last[rest]) coins.push(last[rest]);
  return coins.sort((a, b) => b - a);
}

/**
 * 等值換算可以拿來出題的面額：要有比它小的錢湊得出一樣多，而且天平放得下；只能拿自己的不出。
 * 一個都不剩時全部放回來（放同一枚就一樣多），練習才不會空著。
 */
export function exchangeTargets(coins: Coin[]): Coin[] {
  const targets = coins.filter(({ value }) => {
    const smaller = coins.map((coin) => coin.value).filter((v) => v < value);
    return fewestCoins(value, smaller, PAN_LIMIT).length > 0;
  });
  return targets.length > 0 ? targets : coins;
}

/** 抽一題等值換算；還有別的可以出，就不連出同一枚 */
export function pickExchangeTarget(coins: Coin[], previous?: Coin, rng: Rng = Math.random): Coin {
  const targets = exchangeTargets(coins);
  const fresh = targets.filter((coin) => coin.value !== previous?.value);
  const pool = fresh.length > 0 ? fresh : targets;
  return pool[Math.floor(rng() * pool.length)];
}

/** 客人會拿出哪幾張：從大張的開始付，日常少見的 200、2000 元不用 */
export function payWith(amount: number): number[] {
  const money: number[] = [];
  let rest = amount;
  for (const value of [1000, 500, 100, 50]) {
    while (rest >= value) {
      money.push(value);
      rest -= value;
    }
  }
  return money;
}

/** 找零題：一定有錢要找。剛好付清的題目沒有東西可以放，學生按不了確定 */
export function createChangeTask(maxAmount: number, rng: Rng = Math.random) {
  let question = createChangeQuestion(maxAmount, rng);
  for (let i = 0; question.change === 0 && i < 20; i++) question = createChangeQuestion(maxAmount, rng);
  if (question.change === 0) question = { ...question, price: question.price - 1, change: 1 };
  return { ...question, money: payWith(question.paid) };
}
