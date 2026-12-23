// 直接改頂點做出來的形狀。教學單元的場景在自己引擎的 worker 裡重跑時，形狀只記指紋、不真的做（three-lite/made.ts）；
// 會讀或改頂點的那一段包在 made() 裡，worker 就跳過它，只記名字與參數。
import * as THREE from "three";

/**
 * @template {THREE.BufferGeometry} G
 * @param {string} _name 這種做法的名字，不能重複
 * @param {unknown[]} _args 影響結果的每一個參數（數字、陣列、輪廓、別的形狀）
 * @param {() => G} build
 * @returns {G}
 */
export const made = (_name, _args, build) => build();

/** 把幾個零件照各自的矩陣併成一塊，只留位置與法線 @param {{ geometry: THREE.BufferGeometry, matrix: THREE.Matrix4 }[]} parts */
export function joined(parts) {
  const all = parts.map(({ geometry, matrix }) => (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(matrix)), out = new THREE.BufferGeometry();
  for (const name of ["position", "normal"]) {
    const list = all.map((g) => g.attributes[name].array), array = new Float32Array(list.reduce((n, a) => n + a.length, 0));
    let at = 0;
    for (const a of list) { array.set(a, at); at += a.length; }
    out.setAttribute(name, new THREE.BufferAttribute(array, 3));
  }
  for (const g of all) g.dispose();
  return out;
}
