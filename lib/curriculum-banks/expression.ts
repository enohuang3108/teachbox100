/**
 * 重算數學題用的小計算機：只認數字、四則、次方、括號、比較，和下面列的函式，不用 eval。
 * 驗算式寫在 content/banks/meta/<代號>.json 的 check，不會出現在題目裡。
 */
const FUNCTIONS: Record<string, (...n: number[]) => number> = {
  max: Math.max,
  min: Math.min,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  abs: Math.abs,
  sqrt: Math.sqrt,
  mod: (a, b) => a - b * Math.floor(a / b),
  gcd: (...n) => n.reduce(gcd),
  lcm: (...n) => n.reduce((a, b) => (a * b) / gcd(a, b)),
  sum: (...n) => n.reduce((a, b) => a + b, 0),
};
function gcd(a: number, b: number): number {
  return b === 0 ? Math.abs(a) : gcd(b, a % b);
}

export const same = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

const COMPARE: Record<string, (a: number, b: number) => boolean> = {
  "=": same,
  "!=": (a, b) => !same(a, b),
  "<": (a, b) => a < b && !same(a, b),
  ">": (a, b) => a > b && !same(a, b),
  "<=": (a, b) => a < b || same(a, b),
  ">=": (a, b) => a > b || same(a, b),
};

/** 「7 ? 9」問的是大小關係，回傳 ＞＜＝ 其中一個 */
export function evaluate(source: string): number | boolean | string {
  const text = source.replace(/[×✕]/g, "*").replace(/[÷]/g, "/").replace(/[−－–]/g, "-").replace(/＋/g, "+");
  const tokens = text.match(/\d+(?:\.\d+)?|[a-z]+|!=|<=|>=|[-+*/^(),=<>?]|\S/gi) ?? [];
  let at = 0;
  const take = (token?: string) => {
    if (token !== undefined && tokens[at] !== token) throw new Error(`「${source}」第 ${at + 1} 段應該是 ${token}`);
    return tokens[at++];
  };

  function atom(): number {
    const token = take();
    if (token === "(") {
      const value = sum();
      take(")");
      return value;
    }
    if (token && /^\d/.test(token)) return Number(token);
    if (token === "pi") return Math.PI;
    const fn = token && Object.hasOwn(FUNCTIONS, token) ? FUNCTIONS[token] : undefined;
    if (!fn) throw new Error(`「${source}」看不懂 ${token ?? "結尾"}`);
    take("(");
    const args = [sum()];
    while (tokens[at] === ",") {
      take();
      args.push(sum());
    }
    take(")");
    return fn(...args);
  }
  // 次方比負號先算：-2^2 = -4
  function power(): number {
    const base = atom();
    if (tokens[at] !== "^") return base;
    take();
    return base ** signed();
  }
  function signed(): number {
    if (tokens[at] !== "-") return power();
    take();
    return -signed();
  }
  function product(): number {
    let value = signed();
    while (tokens[at] === "*" || tokens[at] === "/") value = take() === "*" ? value * signed() : value / signed();
    return value;
  }
  function sum(): number {
    let value = product();
    while (tokens[at] === "+" || tokens[at] === "-") value = take() === "+" ? value + product() : value - product();
    return value;
  }

  const left = sum();
  let result: number | boolean | string = left;
  if (tokens[at] === "?") {
    take();
    const right = sum();
    result = same(left, right) ? "＝" : left > right ? "＞" : "＜";
  } else if (at < tokens.length && Object.hasOwn(COMPARE, tokens[at])) {
    result = COMPARE[take()](left, sum());
  }
  if (at < tokens.length) throw new Error(`「${source}」多了 ${tokens[at]}`);
  if (typeof result === "number" && !Number.isFinite(result)) throw new Error(`「${source}」算不出數字`);
  return result;
}

/** 選項寫的數值：「8 顆」「1/2」「1又1/2」「3 點半」「3＋5」。不是單一數值就回 null */
export function valueOf(option: string): number | null {
  const text = option.trim().replace(/[−－]/g, "-").replace(/^第\s*/, "");
  const clock = text.match(/^(\d+) 點(半)?$/);
  if (clock) return Number(clock[1]) + (clock[2] ? 0.5 : 0);
  const mixed = text.match(/^(-?)(\d+)\s*又\s*(\d+)\/(\d+)\D*$/);
  if (mixed) return (mixed[1] ? -1 : 1) * (Number(mixed[2]) + Number(mixed[3]) / Number(mixed[4]));
  const plain = text.match(/^(-?\d+(?:\.\d+)?(?:\/\d+)?)(?:\s*[^\d\s+\-*/×÷＋^=<>][^\d]*)?$/);
  try {
    const value = evaluate(plain ? plain[1] : text);
    return typeof value === "number" ? value : null;
  } catch {
    return null;
  }
}
