// 形狀的指紋：教學單元的場景程式（components/<單元>/place.js）在 worker 裡重跑一次時，不真的算形狀，只把「怎麼做的」
// （類別、參數、之後轉了縮了多少）混成一個數字，拿去場景檔裡找打包時算好的那一份。
// 打包那一側（scripts/launcher/export-practice.mjs，真的 three.js）用同一個檔算，兩邊才對得起來。

/** 兩個 32 位元的狀態：做完合成一個 53 位元的整數（指紋） */
export interface Print { a: number; b: number }

let A = 0, B = 0;
const word = (n: number) => {
  A = Math.imul(A ^ n, 0x9e3779b1); A ^= A >>> 15;
  B = Math.imul(B ^ n, 0x85ebca77) + 0x27d4eb2f; B ^= B >>> 13;
};
/** 小數取到約萬分之一；乘 9973.1 是讓常見的數字（0.05、1.25…）不會剛好落在進位的邊上 */
const num = (x: number) => word(Math.round(x * 9973.1) | 0);
const text = (s: string) => { for (let i = 0; i < s.length; i++) word(s.charCodeAt(i)); };

/** 參數：數字、字串、陣列、Vector2／3、輪廓（Shape）、曲線、別的形狀、選項物件 */
function feed(v: unknown): void {
  if (typeof v === "number") num(v);
  else if (typeof v === "string") text(v);
  else if (typeof v === "boolean") word(v ? 3 : 5);
  else if (v === null || v === undefined) word(7);
  else if (Array.isArray(v) || ArrayBuffer.isView(v)) { const list = v as ArrayLike<unknown>; word(list.length); for (let i = 0; i < list.length; i++) feed(list[i]); }
  else {
    const o = v as { a?: number; b?: number; steps?: unknown[]; holes?: unknown[]; points?: unknown[]; closed?: boolean; isBufferGeometry?: boolean; elements?: number[]; x?: number; y?: number; z?: number; w?: number };
    if (o.isBufferGeometry) {
      if (o.a === undefined) throw new Error("這個形狀沒有指紋：直接改頂點的要包在 made()（lib/gl/made.js）");
      word(o.a); word(o.b!);
    } else if (o.steps) { feed(o.steps); feed(o.holes ?? null); } else if (o.points) { feed(o.points); feed(!!o.closed); } else if (o.elements) feed(o.elements);
    else if (typeof o.x === "number") { num(o.x); num(o.y!); if (o.z !== undefined) num(o.z); if (o.w !== undefined) num(o.w); }
    else for (const [k, value] of Object.entries(o)) if (value !== undefined) { text(k); feed(value); }
  }
}

/** 從頭算一個形狀的指紋 */
export function seed(g: object, kind: string, args: ArrayLike<unknown>) {
  A = 0x1b873593; B = 0x52dce729;
  text(kind);
  // 後面沒給的參數不算：new BoxGeometry(1, 1, 1) 跟多帶 undefined 的一樣
  let n = args.length;
  while (n && args[n - 1] === undefined) n--;
  for (let i = 0; i < n; i++) feed(args[i]);
  (g as Print).a = A; (g as Print).b = B;
}
/** 在原本的形狀上再做一件事（轉、縮、搬） */
export function turn(g: object, kind: string, args: ArrayLike<unknown>) {
  A = (g as Print).a; B = (g as Print).b;
  text(kind);
  for (let i = 0; i < args.length; i++) feed(args[i]);
  (g as Print).a = A; (g as Print).b = B;
}
export const printOf = ({ a, b }: Print) => (b & 0x1fffff) * 4294967296 + (a >>> 0);
