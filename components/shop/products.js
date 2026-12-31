// 商品模型：付款、購物共用的 27 個商品。三色平塗、零件用首頁浮島同一套 kit()，造型原創、不放真的品牌。
// 約定：底部在 y=0、中心在 x=z=0、正面朝 +z，放得進 2.4 寬 × 2.4 高 × 2 深（單位跟首頁浮島不同，由場景縮放）。
import * as THREE from "three";
import { FOOD } from "./products-food";
import { GOODS } from "./products-goods";

/** @type {Record<string, (K: any, g: THREE.Group) => void>} */
const PRODUCTS = { ...FOOD, ...GOODS };

/** @type {WeakMap<object, Map<string, THREE.Group>>} 同一個場景裡同一種商品只造一次，之後都是共用幾何的副本 */
const made = new WeakMap();

/** 造一個商品；K 是 kit(createToon()) */
export function buildProduct(K, id) {
  let shelf = made.get(K);
  if (!shelf) made.set(K, (shelf = new Map()));
  let g = shelf.get(id);
  if (!g) {
    g = new THREE.Group();
    (PRODUCTS[id] ?? ((K, g) => K.box(1.6, 1.6, 1.6, "#e2583a", g, 0, 0.8, 0)))(K, g);
    // 站好：最低點貼地、左右前後置中，太大的縮進約定的尺寸。照真正的頂點量，轉過的零件也不會浮起來
    const box = new THREE.Box3().setFromObject(g, true), mid = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const fit = Math.min(1, 2.4 / size.x, 2.4 / size.y, 2 / size.z);
    for (const o of g.children) { o.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z)).multiplyScalar(fit); o.scale.multiplyScalar(fit); }
    K.bake(g, []);
    shelf.set(id, g);
  }
  return g.clone();
}
