// 視窗大小：載入中讀 innerWidth 會逼瀏覽器先排版一次，CSS 還沒到、排了也白排，白板條件要 45 毫秒，worker 也跟著晚開。
// 媒體查詢只要算樣式、不用排版，所以載入中改用它二分逼近（跟 innerWidth 一樣含捲軸）；頁面載完就照常問。

const probe = (side: "width" | "height", guess: number) => {
  const atLeast = (n: number) => matchMedia(`(min-${side}:${n}px)`).matches;
  if (atLeast(guess) && !atLeast(guess + 1)) return guess;
  let lo = 0, hi = 16384;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (atLeast(mid)) lo = mid; else hi = mid; }
  return lo;
};

export function screenSize() {
  if (document.readyState === "complete") return { width: innerWidth, height: innerHeight };
  return { width: probe("width", outerWidth), height: probe("height", outerHeight) };
}
