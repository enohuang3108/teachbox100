// 抽籤島上的骰子、路燈、旗子（爬格子的彈珠台在 ladder-tubes.js，一番賞的攤子在 ichiban-board.js）。造型跟著各單元的封面；正面朝 +z，腳踩在 y 0。
import * as THREE from "three";
import { BRAND } from "@/lib/design-tokens";
import { ROLL_MS } from "@/lib/dice/game";
import { DIE_NORMALS, orientDie, sampleDie } from "@/lib/monopoly/dice";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";

const RED = "#e2583a", CREAM = "#fff3dc";
const FAMILY = CANVAS_FAMILY;

/** 透明底的字；字型分很多小檔，字到了會再畫一次並叫 ready */
export function textPlane(w, h, ready) {
  const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = Math.round((512 * h) / w);
  const c = canvas.getContext("2d"), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  let now = null;
  const write = (text, color, max = Infinity) => {
    if (text === now) return; now = text;
    const ch = [...text], per = ch.length > 3 && w / h < 2 ? Math.ceil(ch.length / 2) : Math.max(1, ch.length), rows = [];
    for (let i = 0; i < ch.length; i += per) rows.push(ch.slice(i, i + per).join(""));
    const draw = () => {
      if (now !== text) return;
      const size = Math.min(max, (canvas.width * 0.86) / per, (canvas.height * 0.86) / Math.max(1, rows.length) / 1.1);
      c.clearRect(0, 0, canvas.width, canvas.height); c.fillStyle = color; c.font = `900 ${size}px ${FAMILY}`; c.textAlign = "center"; c.textBaseline = "middle";
      rows.forEach((row, i) => c.fillText(row, canvas.width / 2, canvas.height / 2 + (i - (rows.length - 1) / 2) * size * 1.1));
      map.needsUpdate = true; ready();
    };
    draw(); loadCanvasFont("900 60px", text || " ").then(draw, () => {});
  };
  return { plane, write };
}

// ---------- 骰子：托盤裡的大骰子，顆數與骰面跟著設定，擲的時候照烘好的軌跡滾 ----------
const PIPS = [[], [[0, 0]], [[-1, 1], [1, -1]], [[-1, 1], [0, 0], [1, -1]], [[-1, -1], [-1, 1], [1, -1], [1, 1]], [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]], [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]]];
/** 還沒擲時每顆朝上的點數 */
const IDLE = [5, 3, 6, 2, 4, 1];
/** 軌跡是邊長 1 的骰子：size 是放大幾倍，kx／kz 是落點攤開幾倍，挑到彼此與盤邊都不穿過去的最大值。rest 是落點的 x、z、轉角 */
const THROWS = {
  1: { size: 2.4, kx: 2.4, kz: 2.4, rest: [[0, 0, -0.72]] },
  2: { size: 2.2, kx: 1.98, kz: 2.2, rest: [[-2.29, 0.18, -0.05], [2.29, -0.18, -0.44]] },
  3: { size: 1.9, kx: 1.33, kz: 1.9, rest: [[-3.69, 0.43, -0.05], [0.21, -0.26, 0.75], [3.49, -0.17, 0.7]] },
  4: { size: 1.8, kx: 2.16, kz: 1.35, rest: [[-2.22, 1.36, -0.02], [2.35, 1.01, -0.44], [-1.7, -1.71, -0.67], [1.57, -0.67, 0.11]] },
  5: { size: 1.7, kx: 1.36, kz: 1.7, rest: [[-3.58, 1.32, -0.04], [0.3, 0.64, 0.73], [3.57, 0.65, -0.51], [-1.92, -0.87, -0.56], [1.63, -1.74, 0.5]] },
  6: { size: 1.7, kx: 1.36, kz: 1.53, rest: [[-3.41, 1.65, -0.04], [0.47, 0.98, 0.73], [3.74, 0.98, -0.51], [-2.68, -0.52, -0.58], [-0.67, -1.07, -0.02], [2.56, -2.01, 0.12]] },
};
const FELT = 1.01, UP = new THREE.Vector3(0, 1, 0);
/** 從軌跡的最高點接手，前面 LIFT 毫秒把骰子從盤上拋到那裡 */
const APEX = 38, LIFT = 300;
/** 每一面的字往哪邊是上 */
const FACE_UP = DIE_NORMALS.map((n) => (n.y ? new THREE.Vector3(0, 0, -n.y) : UP));
const FACE_TURN = DIE_NORMALS.map((n, i) => new THREE.Matrix4().makeBasis(FACE_UP[i].clone().cross(n), FACE_UP[i], n));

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
    const text = FACE_TURN.map((turn) => { const p = textPlane(0.8, 0.8, ready); p.plane.position.z = 0.506; p.plane.updateMatrix(); p.plane.applyMatrix4(turn); words.add(p.plane); return p.write; });
    return { die, pips, words, text };
  });
  let count = 2, wordy = false, values = IDLE, tracks = null, shown = null, toss = null;

  /** 骰子落地是 landing 時，怎麼轉才會 value 朝上；文字再轉正面向鏡頭 */
  function facing(value, landing) {
    const q = orientDie(value, landing);
    if (!wordy) return q;
    const up = FACE_UP[value - 1].clone().applyQuaternion(q).applyQuaternion(landing);
    return q.multiply(new THREE.Quaternion().setFromAxisAngle(DIE_NORMALS[value - 1], Math.atan2(up.x, -up.z)));
  }
  function place(die, x, y, z, q) {
    const { size } = THROWS[count], e = new THREE.Matrix4().makeRotationFromQuaternion(q).elements;
    // 文字轉正後角的位置會變，最低的角不能陷進盤底
    die.quaternion.copy(q); die.position.set(x, FELT + size * Math.max(y, (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9])) / 2), z);
  }
  function settle() {
    const { rest, kx, kz } = THROWS[count]; toss = null;
    rest.forEach(([x, z, yaw], i) => {
      const track = tracks?.[count - 1][i], landing = track ? new THREE.Quaternion().fromArray(track[track.length - 1], 3) : new THREE.Quaternion().setFromAxisAngle(UP, yaw);
      place(dice[i].die, x * kx, 0.5, z * kz, landing.clone().multiply(facing(values[i], landing)));
    });
  }
  return {
    moving: dice.map((d) => d.die),
    load: () => loadThrows().then((data) => { tracks = data?.sets ?? null; }),
    /** roll 換了新的 id 才滾；still 是直接擺結果 */
    set({ count: n, mode, faces, roll }, still) {
      const rolling = roll && roll.id !== shown && tracks && !still && n === count;
      if (toss && roll?.id === shown) return;
      count = n; wordy = mode === "text"; values = roll?.values ?? IDLE; if (roll) shown = roll.id;
      dice.forEach(({ die, pips, words, text }, i) => {
        die.visible = i < count; if (!die.visible) return;
        die.scale.setScalar(THROWS[count].size); pips.visible = !wordy; words.visible = wordy;
        if (wordy) text.forEach((write, k) => write(faces[k] ?? "", BRAND.ink));
      });
      if (!rolling) { settle(); return; }
      toss = { at: performance.now(), dice: tracks[count - 1].map((track, i) => ({ track, turn: facing(values[i], new THREE.Quaternion().fromArray(track[track.length - 1], 3)), p: dice[i].die.position.clone(), q: dice[i].die.quaternion.clone() })) };
    },
    /** 回傳還有沒有在動 */
    step(now) {
      if (!toss) return false;
      const ms = now - toss.at; if (ms >= ROLL_MS) { settle(); return true; }
      const { size, kx, kz } = THROWS[count], k = Math.max(0, Math.min(1, ms / LIFT)), up = 1 - (1 - k) ** 2;
      toss.dice.forEach(({ track, turn, p, q }, i) => {
        const { position: at, rotation } = sampleDie(track, APEX + (Math.max(0, ms - LIFT) / (ROLL_MS - LIFT)) * (track.length - 1 - APEX));
        rotation.multiply(turn);
        if (k === 1) place(dice[i].die, at.x * kx, at.y, at.z * kz, rotation);
        else place(dice[i].die, p.x + (at.x * kx - p.x) * up, ((p.y - FELT) / size) * (1 - up) + at.y * up, p.z + (at.z * kz - p.z) * up, q.clone().slerp(rotation, k));
      });
      return true;
    },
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
