// 三色平塗的幾何零件，跟材質（toon.js）分開：教學單元的 worker 換掉的只有材質（components/practice-lite/toon.ts）
import * as THREE from "three";
import { made } from "@/lib/gl/made";

export function mesh(geo, m, parent, x = 0, y = 0, z = 0){
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o);
  o.castShadow = o.receiveShadow = true;
  return o;
}
export function inst(geo, m, n, parent, colored = false){
  const im = new THREE.InstancedMesh(geo, m, n);
  im.castShadow = im.receiveShadow = true;
  if (colored) for (let i = 0; i < n; i++) im.setColorAt(i, new THREE.Color(1, 1, 1));
  parent.add(im); return im;
}
export function slab(w, d, h, r){
  const s = new THREE.Shape(), x = -w/2, y = -d/2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.ExtrudeGeometry(s, { depth:h, bevelEnabled:false, curveSegments:8 }).rotateX(-Math.PI/2);
}
export const mergeGeos = (list) => made("mergeGeos", [list], () => {
  const pos = [], nor = [];
  for (const g0 of list){ const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); return g;
});
