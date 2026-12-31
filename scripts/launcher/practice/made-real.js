// 打包那一側的 lib/gl/made.js：真的做形狀，再記指紋（要先算，做的時候會改到參數裡的形狀）
import { joined as join } from "../../../lib/gl/made.js";
import { mark, quietly } from "./three-real.js";

export function made(name, args, build) {
  const print = mark({}, name, args), g = quietly(build);
  if (print.a !== undefined) { g.a = print.a; g.b = print.b; }
  return g;
}
export const joined = (parts) => mark(quietly(() => join(parts)), "joined", [parts.map((p) => [p.geometry, p.matrix])]);

