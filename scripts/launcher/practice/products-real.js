// 打包那一側的商品：整個商品算一件，零件的指紋是「第幾個商品的第幾塊」，不管裡面怎麼做的
import { buildProduct as real } from "@/components/shop/products";
import { seed } from "../../../lib/gl/three-lite/hash";
import { quietly } from "./three-real.js";

export function buildProduct(K, id) {
  const g = quietly(() => real(K, id));
  let i = 0;
  g.traverse((o) => { if (o.isMesh && o.geometry.attributes.position) seed(o.geometry, "product", [id, i++]); });
  return g;
}
