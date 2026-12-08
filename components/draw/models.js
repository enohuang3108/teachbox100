// 抽籤島上的骰子（爬格子的石牆在 ladder-wall.js，一番賞的攤子在 ichiban-board.js）。造型跟著各單元的封面；正面朝 +z，腳踩在 y 0。
import * as THREE from "three";
import { BRAND } from "@/lib/design-tokens";

const RED = "#e2583a", CREAM = "#fff3dc";
const FAMILY = '"Chiron GoRound TC Variable", sans-serif';

/** 透明底的字；字型分很多小檔，字到了會再畫一次並叫 ready */
export function textPlane(w, h, ready) {
  const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = Math.round((512 * h) / w);
  const c = canvas.getContext("2d"), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  let now = null;
  const write = (text, color) => {
    if (text === now) return; now = text;
    const ch = [...text], per = ch.length > 3 && w / h < 2 ? Math.ceil(ch.length / 2) : Math.max(1, ch.length), rows = [];
    for (let i = 0; i < ch.length; i += per) rows.push(ch.slice(i, i + per).join(""));
    const draw = () => {
      if (now !== text) return;
      const size = Math.min((canvas.width * 0.86) / per, (canvas.height * 0.86) / Math.max(1, rows.length) / 1.1);
      c.clearRect(0, 0, canvas.width, canvas.height); c.fillStyle = color; c.font = `900 ${size}px ${FAMILY}`; c.textAlign = "center"; c.textBaseline = "middle";
      rows.forEach((row, i) => c.fillText(row, canvas.width / 2, canvas.height / 2 + (i - (rows.length - 1) / 2) * size * 1.1));
      map.needsUpdate = true; ready();
    };
    draw(); document.fonts.load(`900 60px ${FAMILY}`, text || " ").then(draw, () => {});
  };
  return { plane, write };
}

// ---------- 骰子：托盤裡的大骰子，顆數與骰面跟著設定 ----------
const PIPS = [[], [[0, 0]], [[-1, 1], [1, -1]], [[-1, 1], [0, 0], [1, -1]], [[-1, -1], [-1, 1], [1, -1], [1, 1]], [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]], [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]];
/** 每顆朝上、朝前、朝右的點數；左邊是 7 減右邊 */
const SIDES = [[5, 4, 1], [3, 1, 5], [6, 5, 3], [2, 3, 6], [4, 6, 2], [1, 2, 4]];
const SPOTS = {
  1: [3.4, [[0, 0]]], 2: [3, [[-2, 0.3], [2, -0.4]]], 3: [2.6, [[-3, 0.8], [0, -1], [3, 0.7]]],
  4: [2.3, [[-2, -1.5], [2, -1.6], [-2.2, 1.5], [1.9, 1.6]]], 5: [2.2, [[-3, -1.5], [0, -1.6], [3, -1.4], [-1.6, 1.5], [1.7, 1.6]]],
  6: [2.1, [[-3, -1.5], [0, -1.6], [3, -1.4], [-3, 1.5], [0, 1.4], [3, 1.6]]],
};
export function diceTray(K, g, ready) {
  const { m, rbox, mesh, mergeGeos } = K, root = new THREE.Group(); g.add(root);
  rbox(11, 0.9, 7.6, 0.4, "#b98255", root, 0, 0.45, 0); rbox(10, 0.3, 6.6, 0.14, "#3f9a6c", root, 0, 0.86, 0);
  for (const s of [-1, 1]) { rbox(11, 0.8, 0.5, 0.2, "#b98255", root, 0, 1.05, s * 3.55); rbox(0.5, 0.8, 7.6, 0.2, "#b98255", root, s * 5.25, 1.05, 0); }
  const turns = [new THREE.Matrix4().makeRotationX(-Math.PI / 2), new THREE.Matrix4(), new THREE.Matrix4().makeRotationY(Math.PI / 2), new THREE.Matrix4().makeRotationY(-Math.PI / 2)];
  const dice = SIDES.map(([top, near, right], k) => {
    const die = new THREE.Group(), pips = new THREE.Group(), words = new THREE.Group(); root.add(die); die.add(pips, words); die.rotation.y = [0.3, -0.35, 0.2, 0.5, -0.2, 0.15][k];
    rbox(1, 1, 1, 0.14, CREAM, die, 0, 0, 0);
    const values = [top, near, right, 7 - right], text = [];
    for (const one of [true, false]) {
      const geos = values.flatMap((v, side) => ((v === 1) === one ? PIPS[v].map(([x, y]) => new THREE.CylinderGeometry(v === 1 ? 0.16 : 0.095, v === 1 ? 0.16 : 0.095, 0.02, 20).rotateX(Math.PI / 2).translate(x * 0.25, y * 0.25, 0.5).applyMatrix4(turns[side])) : []));
      if (geos.length) mesh(mergeGeos(geos), m(one ? RED : "#22203a", { top: one ? RED : "#22203a" }), pips).castShadow = false;
    }
    values.forEach((v, side) => { const p = textPlane(0.8, 0.8, ready); p.plane.position.z = 0.506; p.plane.updateMatrix(); p.plane.applyMatrix4(turns[side]); words.add(p.plane); text.push([v, p.write]); });
    return { die, pips, words, text };
  });
  return {
    moving: dice.map((d) => d.die),
    set(count, mode, faces) {
      const [size, at] = SPOTS[count] ?? SPOTS[2];
      dice.forEach(({ die, pips, words, text }, i) => {
        die.visible = i < at.length; if (!die.visible) return;
        die.scale.setScalar(size); die.position.set(at[i][0], 1.01 + size / 2, at[i][1]);
        pips.visible = mode === "number"; words.visible = !pips.visible;
        if (words.visible) for (const [v, write] of text) write(faces[v - 1] ?? "", BRAND.ink);
      });
    },
  };
}
