// 打包那一側的三色平塗：材質記住自己的配方，商品要照著在 worker 裡再做一次
import { createToon as real } from "@/components/cannon/toon";

export function createToon(options) {
  const C = real(options);
  return { ...C, mat: (hex, o = {}) => Object.assign(C.mat(hex, o), { recipe: [hex, o] }) };
}
