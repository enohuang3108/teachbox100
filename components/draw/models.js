// 抽籤島上的骰子、路燈、旗子（爬格子的彈珠台在 ladder-tubes.js，一番賞的攤子在 ichiban-board.js）。造型跟著各單元的封面；正面朝 +z，腳踩在 y 0。
import * as THREE from "three";
import { BRAND } from "@/lib/design-tokens";
import { createTray, FACE_UP, IDLE } from "@/lib/draw/dice-tray";
import { FACE_NORMALS } from "@/lib/monopoly/dice-math";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";
import { paintWords, wordsSize } from "./faces";

const RED = "#e2583a", CREAM = "#fff3dc";

/** 透明底的字；字型分很多小檔，字到了會再畫一次並叫 ready */
export function textPlane(w, h, ready) {
  const canvas = document.createElement("canvas"); [canvas.width, canvas.height] = wordsSize(w, h);
  const c = canvas.getContext("2d"), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  let now = null;
  const write = (text, color, max = Infinity) => {
    if (text === now) return; now = text;
    const draw = () => { if (now !== text) return; paintWords(c, w, h, text, color, CANVAS_FAMILY, max); map.needsUpdate = true; ready(); };
    draw(); loadCanvasFont("900 60px", text || " ").then(draw, () => {});
  };
  return { plane, write };
}

// ---------- 骰子：托盤裡的大骰子，顆數與骰面跟著設定，擲的時候照烘好的軌跡滾 ----------
const PIPS = [[], [[0, 0]], [[-1, 1], [1, -1]], [[-1, 1], [0, 0], [1, -1]], [[-1, -1], [-1, 1], [1, -1], [1, 1]], [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]], [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]];
/** 每一面怎麼從正面（+z）轉過去 */
const FACE_TURN = FACE_NORMALS.map((n, i) => { const z = new THREE.Vector3(...n), y = new THREE.Vector3(...FACE_UP[i]); return new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z); });

/** 匯出時代替骰面的字，六顆共用一張 */
const tiny = typeof document === "undefined" ? null : new THREE.CanvasTexture(Object.assign(document.createElement("canvas"), { width: 1, height: 1 }));

let throws;
const loadThrows = () => (throws ??= fetch("/3d_model/dice-throws.json").then((r) => { if (!r.ok) throw new Error("Dice throws unavailable"); return r.json(); }).catch(() => { throws = undefined; return null; }));

export function diceTray(K, g, ready) {
  const { m, rbox, mesh, mergeGeos } = K, root = new THREE.Group(); g.add(root);
  rbox(14, 0.9, 9.8, 0.4, "#b98255", root, 0, 0.45, 0); rbox(13, 0.3, 8.8, 0.14, "#3f9a6c", root, 0, 0.86, 0);
  for (const s of [-1, 1]) { rbox(14, 0.8, 0.5, 0.2, "#b98255", root, 0, 1.05, s * 4.65); rbox(0.5, 0.8, 9.8, 0.2, "#b98255", root, s * 6.75, 1.05, 0); }
  const dice = IDLE.map(() => {
    const die = new THREE.Group(), pips = new THREE.Group(), words = new THREE.Group(); root.add(die); die.add(pips, words);
    rbox(1, 1, 1, 0.14, CREAM, die, 0, 0, 0);
    for (const one of [true, false]) {
      const geos = FACE_TURN.flatMap((turn, i) => ((i === 0) === one ? PIPS[i + 1].map(([x, y]) => new THREE.CylinderGeometry(one ? 0.16 : 0.095, one ? 0.16 : 0.095, 0.02, 20).rotateX(Math.PI / 2).translate(x * 0.25, y * 0.25, 0.5).applyMatrix4(turn)) : []));
      mesh(mergeGeos(geos), m(one ? RED : "#22203a", { top: one ? RED : "#22203a" }), pips).castShadow = false;
    }
    const text = FACE_TURN.map((turn) => { const p = textPlane(0.8, 0.8, ready); p.plane.position.z = 0.506; p.plane.updateMatrix(); p.plane.applyMatrix4(turn); words.add(p.plane); return Object.assign(p.write, { plane: p.plane }); });
    return { die, pips, words, text };
  });
  const tray = createTray();
  const place = () => tray.poses.forEach(({ p, q }, i) => { dice[i].die.position.set(...p); dice[i].die.quaternion.set(...q); });
  return {
    moving: dice.map((d) => d.die),
    exports: () => ({
      dyn: dice.map(({ die, pips, words, text }, i) => {
        pips.name = "pips"; words.name = "words"; text.forEach(({ plane }, k) => { plane.name = `face${k}`; plane.material.map = tiny; });
        return { o: die, role: "die", i, merge: true };
      }),
    }),
    load: () => loadThrows().then((data) => tray.load(data?.sets ?? null)),
    /** roll 換了新的 id 才滾；still 是直接擺結果 */
    set(view, still) {
      if (!tray.set(view, still, performance.now())) return;
      dice.forEach(({ die, pips, words, text }, i) => {
        die.visible = i < tray.count; if (!die.visible) return;
        die.scale.setScalar(tray.size); pips.visible = !tray.wordy; words.visible = tray.wordy;
        if (tray.wordy) text.forEach((write, k) => write(view.faces[k] ?? "", BRAND.ink));
      });
      place();
    },
    /** 回傳還有沒有在動 */
    step(now) { const moving = tray.step(now); if (moving) place(); return moving; },
  };
}

export function lampAt(K, g, x, z) {
  const o = new THREE.Group(); o.position.set(x, 0.3, z); g.add(o); const { cyl, mesh, m } = K, NAVY = "#3b4560";
  cyl(0.42, 0.55, 0.4, NAVY, o, 0, 0.2, 0, 16); cyl(0.11, 0.15, 5.2, NAVY, o, 0, 2.9, 0, 12); cyl(0.36, 0.24, 0.22, NAVY, o, 0, 5.55, 0, 16);
  mesh(new THREE.SphereGeometry(0.62, 24, 16), m("#ffe1a0", { top: "#fff3cf", right: "#ffd27a" }), o, 0, 6.15, 0); cyl(0.12, 0.46, 0.28, NAVY, o, 0, 6.8, 0, 16);
}

export function flagAt(K, g, x, z, color) {
  const o = new THREE.Group(); o.position.set(x, 0, z); g.add(o); const { cyl, mesh, m } = K;
  cyl(0.36, 0.46, 0.35, "#3b4560", o, 0, 0.17, 0, 16); cyl(0.09, 0.11, 8, CREAM, o, 0, 4.2, 0, 10); mesh(new THREE.SphereGeometry(0.2, 16, 12), m("#f2b632"), o, 0, 8.3, 0);
  // 旗面有一點波浪，不是一片平板
  const geo = new THREE.BoxGeometry(3, 1.8, 0.08, 16, 1, 1).translate(1.5, 0, 0), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sin(p.getX(i) * 2.1) * 0.16); geo.computeVertexNormals();
  mesh(geo, m(color), o, 0.08, 7.1, 0);
}
