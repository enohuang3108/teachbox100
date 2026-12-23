// worker 裡的 components/shop/products.js：27 個商品打包時就做好放在場景檔裡，這裡照著擺零件
import type { ToonOptions } from "./toon";
import { BufferGeometry, Group, Mesh, type Material } from "@/lib/gl/three-lite";

/** 一個零件：形狀的指紋（兩段）、材質、投不投影子、接不接影子、位置（4×4） */
export type ProductPart = [a: number, b: number, hex: string, options: ToonOptions, cast: 0 | 1, receive: 0 | 1, matrix: number[]];
let shelf: Record<string, ProductPart[]> = {};
export const stock = (products: Record<string, ProductPart[]>) => { shelf = products; };

const mats = new Map<string, Material>();
export function buildProduct(K: { C: { mat: (hex: string, o: ToonOptions) => Material } }, id: string) {
  const g = new Group();
  for (const [a, b, hex, options, cast, receive, matrix] of shelf[id] ?? []) {
    const key = hex + JSON.stringify(options), geo = new BufferGeometry();
    let mat = mats.get(key);
    if (!mat) mats.set(key, (mat = K.C.mat(hex, options)));
    geo.a = a; geo.b = b;
    const o = new Mesh(geo, mat);
    o.castShadow = !!cast; o.receiveShadow = !!receive; o.matrixAutoUpdate = false; o.matrix.fromArray(matrix);
    g.add(o);
  }
  return g;
}
