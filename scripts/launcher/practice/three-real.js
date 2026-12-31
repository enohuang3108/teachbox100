// 真的 three.js，外面包一層：每個形狀記下自己是怎麼做出來的（lib/gl/three-lite/hash.ts），跟 worker 裡的替身算出同一個指紋。
import * as THREE from "three";
import { RoundedBoxGeometry as RoundedBox } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries as merge } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { seed, turn } from "../../../lib/gl/three-lite/hash";

export * from "three";

/** 正在做形狀的裡面：three.js 自己會再呼叫別的方法，不要重複記 */
let deep = 0;
export const quietly = (run) => { deep++; try { return run(); } finally { deep--; } };
export const mark = (g, kind, args) => { if (!deep) seed(g, kind, args); return g; };

const shape = (kind, Base) => class extends Base { constructor(...args) { deep++; super(...args); deep--; mark(this, kind, args); } };
export const BoxGeometry = shape("Box", THREE.BoxGeometry), SphereGeometry = shape("Sphere", THREE.SphereGeometry), CylinderGeometry = shape("Cylinder", THREE.CylinderGeometry), ConeGeometry = shape("Cone", THREE.ConeGeometry),
  TorusGeometry = shape("Torus", THREE.TorusGeometry), PlaneGeometry = shape("Plane", THREE.PlaneGeometry), CircleGeometry = shape("Circle", THREE.CircleGeometry), IcosahedronGeometry = shape("Icosahedron", THREE.IcosahedronGeometry),
  DodecahedronGeometry = shape("Dodecahedron", THREE.DodecahedronGeometry), CapsuleGeometry = shape("Capsule", THREE.CapsuleGeometry), LatheGeometry = shape("Lathe", THREE.LatheGeometry), TubeGeometry = shape("Tube", THREE.TubeGeometry),
  ExtrudeGeometry = shape("Extrude", THREE.ExtrudeGeometry), RingGeometry = shape("Ring", THREE.RingGeometry), RoundedBoxGeometry = shape("RoundedBox", RoundedBox);
export const mergeGeometries = (list) => mark(quietly(() => merge(list)), "merge", [list]);

const proto = THREE.BufferGeometry.prototype;
for (const [name, kind] of Object.entries({ rotateX: "rx", rotateY: "ry", rotateZ: "rz", translate: "t", scale: "s", applyMatrix4: "m", applyQuaternion: "q" })) {
  const real = proto[name];
  proto[name] = function (...args) { quietly(() => real.apply(this, args)); if (!deep) { if (this.a === undefined) throw new Error(`${name}：這個形狀沒有指紋，直接改頂點的要包在 made() 裡`); turn(this, kind, args); } return this; };
}
for (const name of ["clone", "toNonIndexed"]) { const real = proto[name]; proto[name] = function () { const g = quietly(() => real.call(this)); g.a = this.a; g.b = this.b; return g; }; }

const STEPS = { moveTo: "M", lineTo: "L", quadraticCurveTo: "Q", bezierCurveTo: "C", absarc: "A", closePath: "Z" };
const traced = (Base) => {
  class Traced extends Base { constructor(points) { deep++; super(points); deep--; this.steps = points ? ["P", points] : []; } }
  for (const [name, kind] of Object.entries(STEPS)) Traced.prototype[name] = function (...args) { if (!deep) this.steps.push(kind, ...args); quietly(() => Base.prototype[name].apply(this, args)); return this; };
  return Traced;
};
export const Path = traced(THREE.Path), Shape = traced(THREE.Shape);
/** 照片不用真的抓 */
export class TextureLoader { load() { return new THREE.Texture(); } }
