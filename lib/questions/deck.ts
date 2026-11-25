/** 可序列化的出題進度；題庫內容或篩選範圍改變時重新洗牌。 */
export interface QuestionDeck {
  key: string;
  remaining: number[];
}

export function shuffleQuestions<T>(items: T[], random = Math.random): T[] {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/** ordered = 老師選「依照題庫順序」：照題庫原本的順序，不洗牌 */
export function orderQuestions<T>(items: T[], ordered: boolean, random = Math.random): T[] {
  return ordered ? [...items] : shuffleQuestions(items, random);
}

/** 每題只出一次，整份耗盡後才重新排；不修改傳入的題庫或進度。 */
export function drawFromDeck<T>(
  pool: T[],
  deck: QuestionDeck | null | undefined,
  random = Math.random,
  ordered = false,
): { item: T | null; deck: QuestionDeck } {
  // 順序方式也算進 key：中途切換就照新的方式從頭排
  const key = (ordered ? "ordered:" : "") + JSON.stringify(pool);
  const remaining = deck?.key === key && deck.remaining.length > 0
    ? deck.remaining
    : orderQuestions(pool.map((_, index) => index), ordered, random);
  return {
    item: pool[remaining[0]] ?? null,
    deck: { key, remaining: remaining.slice(1) },
  };
}
