import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { V3 } from "@/lib/gl/math";
import { BOARD_MAX, boardLayout, FACE, TICKET } from "./board";
import { hitInstance } from "./pick";

/** 籤底下的影子：圓角的薄片（components/cannon/toon.js 的 slab） */
function hole() {
  const s = new THREE.Shape(), { w, h } = TICKET, x = w / 2, y = h / 2, r = 0.32;
  s.moveTo(r - x, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, r - y); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(r - x, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, r - y); s.quadraticCurveTo(-x, -y, r - x, -y);
  return new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 8 });
}

describe("點到攤子上第幾張籤", () => {
  it.each([1, 7, 40, BOARD_MAX])("%i 張：跟 three.js 的 Raycaster 點到同一張", (count) => {
    const { spots, scale } = boardLayout(count, ...FACE.area), geo = hole();
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), BOARD_MAX), m = new THREE.Matrix4();
    mesh.count = count;
    spots.forEach(({ x, y }, i) => mesh.setMatrixAt(i, m.makeScale(scale, scale, scale).setPosition(x, y + FACE.mid, 0.13)));
    mesh.position.set(-14, 1.87, 12.8); mesh.rotation.set(-0.68, 0.14, 0); mesh.scale.setScalar(0.58); mesh.updateMatrixWorld();
    const pos = geo.attributes.position.array, idx = Array.from({ length: pos.length / 3 }, (_, i) => i);
    const ray = new THREE.Raycaster(), eye = new THREE.Vector3(), to = new THREE.Vector3();
    let seed = 11, hits = 0, misses = 0;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 1500; i++) {
      // 落點鋪滿整個台面，超出邊緣一點；從正面與斜一點的地方看
      to.set((random() - 0.5) * 11, FACE.mid + (random() - 0.5) * 6.6, 0.15).applyMatrix4(mesh.matrixWorld);
      eye.set(-12 + random() * 6 - 3, 6 + random() * 5, 30);
      ray.set(eye, to.sub(eye).normalize());
      const want = ray.intersectObject(mesh)[0]?.instanceId ?? -1;
      expect(hitInstance({ pos, idx }, mesh.matrixWorld.elements, mesh.instanceMatrix.array as Float32Array, count, eye.toArray() as V3, to.toArray() as V3)).toBe(want);
      if (want < 0) misses++; else hits++;
    }
    expect(Math.min(hits, misses)).toBeGreaterThan(100);
  });
});
