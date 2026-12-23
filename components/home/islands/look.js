// 首頁地景共用的圓鈍形狀與混合林。顏色在 themes.js
import * as THREE from "three";
import { made } from "@/lib/gl/made";

/** 一團圓鈍、不太規則的形狀：樹冠、矮叢、羊毛都用它。lump 越大越凹凸 */
export const blob = (seed, detail = 3, lump = 0.07) => made("blob", [seed, detail, lump], () => {
  const geo = new THREE.IcosahedronGeometry(1, detail), p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + lump * (Math.sin(v.x * 3.1 + seed) + Math.sin(v.y * 3.7 + seed * 2.3) + Math.sin(v.z * 3.3 + seed * 1.7)) / 1.6);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
});

/** 把針葉樹換成混合林：每六棵兩棵針葉、四棵圓冠，圓冠依序用這四色。照位置決定，每套配色同一個地方都是同一種樹，只差顏色 */
export function grove(K, [a, b, c, d], trunk) {
  const kinds = [null, a, b, null, c, d];
  const { pine, mesh, m } = K, crowns = [1, 4].map((s) => blob(s));
  K.pine = (g, x, z, s, y = 0) => {
    const i = Math.abs(Math.round(x * 1.7 + z * 2.9)), c = kinds[i % kinds.length];
    if (!c) return pine(g, x, z, s, y);
    const t = new THREE.Group(); t.position.set(x, y, z); t.scale.setScalar(s); g.add(t);
    // tag：每一種樹各自一份材質。有的配色兩種樹同色、樹幹跟木頭同色，共用材質的話合併出來的批次每套不一樣，匯出時對不起來
    mesh(new THREE.CylinderGeometry(.1, .15, 1.7, 7), m(trunk, { tag: "trunk" }), t, 0, .85, 0);
    const top = mesh(crowns[i % 2], m(c, { top: new THREE.Color(c).offsetHSL(0, 0, .035).getStyle(), right: new THREE.Color(c).offsetHSL(0, 0, -.035).getStyle(), tag: `crown${i % kinds.length}` }), t, 0, 2.05, 0);
    top.scale.set(1.08, .98, 1.08); top.rotation.y = i;
    return t;
  };
}
