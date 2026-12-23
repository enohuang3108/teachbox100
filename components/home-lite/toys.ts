// 首頁大富翁站與扭蛋站的玩具：照 components/home/islands/models.js 的 monopolyIsland、gachaIsland（含 gachaMachine 的 pose）搬過來。
// 物件是匯出的 Node（lib/gl/node.ts），寫法跟 three.js 一樣；紙籤上的字在主執行緒寫好（有字型）再傳回來。
import type { Node } from "@/lib/gl/node";
import type { V3 } from "@/lib/gl/math";
import type { Draw, Geo, Mat } from "@/lib/gl/renderer";
import { quatAxisAngle, quatFromEuler, quatFromUnitVectors, quatMul, quatSlerp, type Quat } from "@/lib/gl/quat";

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => ((k = clamp(k)), k * k * (3 - 2 * k));
const outBack = (k: number) => { k = clamp(k); return 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; };
const bounce = (k: number) => { k = clamp(k); const a = 7.5625, d = 2.75; return k < 1 / d ? a * k * k : k < 2 / d ? a * (k -= 1.5 / d) * k + 0.75 : k < 2.5 / d ? a * (k -= 2.25 / d) * k + 0.9375 : a * (k -= 2.625 / d) * k + 0.984375; };
/** 世界座標換到某個物件的座標（inv 是它世界矩陣的反矩陣） */
const toLocal = (inv: ArrayLike<number>, [x, y, z]: V3): V3 => [inv[0] * x + inv[4] * y + inv[8] * z + inv[12], inv[1] * x + inv[5] * y + inv[9] * z + inv[13], inv[2] * x + inv[6] * y + inv[10] * z + inv[14]];

export interface ToysFile {
  monopoly: { cells: [number, number][]; rest: V3; faces: [number, V3][]; y0: number; at: V3 };
  gacha: {
    caps: { p: V3; q: Quat }[]; cols: string[]; end: V3; PW: number; PH: number; x: number; z: number;
    machineInv: number[]; groupInv: number[]; lids: [number, number, number][]; paper: number;
  };
}

export function createToys(T: ToysFile, mats: Mat[], nodes: { role: string; i: number; extra?: Record<string, number | boolean>; node: Node; draws: Draw[] }[], ask: (text: string, max: number) => void) {
  const pick = (role: string) => nodes.filter((n) => n.role === role).sort((a, b) => a.i - b.i);
  const one = (role: string) => pick(role)[0];

  // ---------- 大富翁站 ----------
  const M = T.monopoly;
  let moved = false;
  const tiles = pick("tile").map((x) => ({ o: x.node, k: 0, touched: 0, placed: false }));
  const tokens = pick("token").map((x) => ({ o: x.node, at: x.extra!.at as number, off: x.extra!.off as number }));
  const B = one("balloon")?.node, D = one("dice")?.node;
  const up = (num: number) => quatFromUnitVectors(M.faces.find((f) => f[0] === num)![1], [0, 1, 0]);
  let roll: { t: number; num: number; q0: Quat; q1: Quat; ax: V3 } | null = null, walk: { tk: (typeof tokens)[number]; t: number; n: number; from: number } | null = null, turnIdx = 0;
  const put = (tk: (typeof tokens)[number], pos: number, lift = 0) => {
    const a = M.cells[Math.floor(pos) % 24], b = M.cells[(Math.floor(pos) + 1) % 24], k = pos - Math.floor(pos);
    tk.o.position.set(mix(a[0], b[0], k) + tk.off, 0.95 + lift, mix(a[1], b[1], k) - tk.off);
  };
  const quatOf = (n: Node) => n.quaternion ?? quatFromEuler(n.rotation.toArray());
  function rollDice() {
    if (roll || walk || !D) return;
    const num = 1 + Math.floor(Math.random() * 6), l = Math.hypot(1, 0.3, -0.8);
    roll = { t: 0, num, q0: quatOf(D), q1: quatMul(quatAxisAngle([0, 1, 0], Math.random() * 6), up(num)), ax: [1 / l, 0.3 / l, -0.8 / l] };
  }
  function monopoly(t: number, dt: number, p: number, cam: V3) {
    if (!D || !B) return;
    if (roll) {
      roll.t += dt;
      const u = roll.t / 1.7;
      if (u >= 1) { D.position.set(...M.rest); D.setQuaternion(roll.q1); walk = { tk: tokens[turnIdx++ % 3], t: 0, n: roll.num, from: 0 }; walk.from = walk.tk.at; roll = null; }
      else {
        const a = clamp(u / 0.22), b = clamp((u - 0.22) / 0.78), from: V3 = [5.4, 10, 6.4], R = M.rest;
        if (u < 0.22) { const e = smooth(a); D.position.set(mix(R[0], from[0], e), mix(R[1], from[1], e), mix(R[2], from[2], e)); }
        else { const e = 1 - (1 - b) ** 2; D.position.set(mix(from[0], R[0], e), mix(from[1], R[1], bounce(Math.min(1, b * 1.12))), mix(from[2], R[2], e)); }
        const spin = quatAxisAngle(roll.ax, (1 - b) ** 2 * -17);
        D.setQuaternion(u < 0.22 ? quatSlerp(roll.q0, quatMul(spin, roll.q1), smooth(a)) : quatMul(spin, roll.q1));
      }
    }
    if (walk) {
      walk.t += dt * 3;
      const s = Math.min(walk.n, walk.t), i = Math.floor(s), k = s - i;
      put(walk.tk, walk.from + i + smooth(k), Math.sin(k * Math.PI) * 1.7);
      for (let j = 0; j <= Math.ceil(s); j++) tiles[(walk.from + j) % 24].touched = 5;
      if (walk.t >= walk.n) { walk.tk.at = (walk.from + walk.n) % 24; walk = null; }
    }
    for (const tk of tokens) { if (!walk || walk.tk !== tk) put(tk, tk.at); tk.o.rotation.y = Math.atan2(cam[0] - M.at[0], cam[2] - M.at[2]) * 0.85; }
    tiles.forEach((tl, i) => {
      tl.touched = Math.max(0, tl.touched - dt);
      const occupied = tokens.some((k) => k.at === i), want = Math.max(clamp(p * 27 - i - 0.5), tl.touched > 0 || occupied ? 1 : 0);
      if (tl.placed && tl.k === want) return; // 停好了：矩陣與影子都不用動
      tl.k += (want - tl.k) * (1 - Math.exp(-dt * 9));
      if (Math.abs(want - tl.k) < 1e-4) tl.k = want;
      tl.placed = moved = true;
      tl.o.rotation.x = Math.PI * (1 - tl.k);
      tl.o.position.y = 0.75 + Math.sin(tl.k * Math.PI) * 2.2;
    });
    B.position.set(3.4 + Math.sin(t * 0.3) * 0.8, 13.5 + Math.sin(t * 0.7) * 0.5, -6 + Math.cos(t * 0.25) * 0.8);
    B.rotation.y = t * 0.12;
  }

  // ---------- 扭蛋站 ----------
  const G = T.gacha;
  const IT = one("capsTop")?.draws[0], IB = one("capsBottom")?.draws[0];
  const crank = one("crank")?.node, cap = one("capsule")?.node, paper = one("paper"), shineG = one("shine")?.node, wheel = one("wheel")?.node;
  const lid = cap?.getObjectByName("lid");
  const lidDraws = ["lidM", "lidIn", "lidLip"].map((n) => cap?.getObjectByName(n)?.draws[0]);
  const caps = G.caps.map((c) => ({ ...c, k: 0 }));
  // 紙籤：1×1、40 段的平面，攤開到哪就重算頂點（gachaMachine 的 unroll）。量化的外框固定包住所有姿勢
  const ROWS = 40, paperGeo = paperShape(ROWS, G.PW, G.PH);
  if (paper?.draws[0]) { paper.draws[0].geo = paperGeo; paper.draws[0].bounds = undefined; }
  let draw: { t: number } | null = null, spin = 0, ci = 0, shake = 0, shook = true;
  function unroll(k: number) {
    const a = paperGeo.arrays!.pos, { min, max } = paperGeo, PH = G.PH, PW = G.PW;
    for (let i = 0; i < (ROWS + 1) * 2; i++) {
      const col = i % 2, s = (Math.floor(i / 2) / ROWS) * PH, flat = k * PH;
      let y = -s, z = 0;
      if (s > flat) { const R0 = 0.32, th = (s - flat) / R0; y = -flat - Math.sin(th) * R0; z = R0 - Math.cos(th) * R0 + th * 0.004; }
      const p: V3 = [(col - 0.5) * PW, y + (PH * k) / 2, z];
      for (let c = 0; c < 3; c++) a[i * 3 + c] = Math.round(clamp((p[c] - min[c]) / (max[c] - min[c])) * 65535);
    }
    paperGeo.version = (paperGeo.version ?? 0) + 1;
  }
  function pose(s: number, gone: number, cam: V3) {
    if (!crank || !cap || !lid || !paper) return;
    crank.rotation.z = -smooth(s / 0.9) * Math.PI * 2;
    const out = clamp((s - 0.8) / 0.9), E = G.end;
    cap.visible = s > 0.8;
    cap.position.set(0, out < 0.18 ? 2.5 : mix(2.5, E[1], bounce((out - 0.18) / 0.5)), mix(3.3, E[2], 1 - (1 - out) ** 2));
    const open = smooth((s - 1.9) / 0.35);
    cap.rotation.x = out < 1 ? (1 - out) ** 2 * -7 : 0;
    lid.rotation.x = -open * 1.9;
    const rise = outBack((s - 2.1) / 0.5), flat = smooth((s - 2.5) / 0.5);
    paper.node.visible = s > 2.1 && gone < 1;
    unroll(0.04 + flat * 0.96);
    paper.node.position.set(0, mix(E[1], 5.2, rise), E[2] + 0.2);
    paper.node.scale.setScalar((0.5 + 0.5 * clamp((s - 2.1) / 0.4)) * (1 - gone));
    cap.scale.setScalar(1 - gone || 0.001);
    // 紙籤轉向鏡頭（只轉 y），再往後仰一點
    const local = toLocal(G.machineInv, cam);
    paper.node.setQuaternion(quatMul(quatAxisAngle([0, 1, 0], Math.atan2(local[0], local[2] - E[2])), quatAxisAngle([1, 0, 0], -0.3)));
  }
  function hide() { if (cap) cap.visible = false; if (paper) paper.node.visible = false; if (crank) crank.rotation.z = 0; }
  function setLid(i: number) { G.lids[i].forEach((m, k) => { const d = lidDraws[k]; if (d) d.mat = mats[m]; }); }
  function drawCapsule() {
    if (draw || !cap) return;
    draw = { t: 0 };
    const n = 1 + Math.floor(Math.random() * 30);
    ask(`${n} 號`, n > 9 ? 150 : 180); // 字在主執行緒寫，寫好了 setPaper
    setLid(ci++ % 5);
    spin = 13;
  }
  const one3: V3 = [1, 1, 1];
  function gacha(t: number, dt: number, p: number, cam: V3) {
    if (draw) {
      draw.t += dt;
      const s = draw.t;
      shake = s < 1 ? Math.sin(s * Math.PI) : 0;
      pose(s, smooth((s - 6.2) / 0.4), cam);
      if (s > 6.7) { draw = null; hide(); }
    }
    // 扭蛋停好就不重算：每一格都標記「改了」會讓整張陰影圖每格重畫
    if (IT && IB && (shake > 0 || shook || caps.some((c, i) => c.k !== clamp(p * 26 + 9 - i)))) {
      shook = shake > 0; moved = true; // 搖完再寫一次，回到原位
      const mt = IT.instances!.matrices, mb = IB.instances!.matrices;
      caps.forEach((c, i) => {
        const want = clamp(p * 26 + 9 - i);
        c.k += (want - c.k) * (1 - Math.exp(-dt * 5));
        if (Math.abs(want - c.k) < 1e-4) c.k = want;
        const k = c.k, drop = (1 - bounce(k)) * 13, at: V3 = [...c.p];
        if (shake > 0) { at[0] += Math.sin(t * 31 + i * 2) * 0.14 * shake; at[1] += Math.abs(Math.sin(t * 24 + i)) * 0.5 * shake; at[2] += Math.cos(t * 27 + i * 3) * 0.14 * shake; }
        at[1] += drop;
        compose(mt, i * 16, at, quatMul(quatFromEuler([(1 - k) * 4, 0, (1 - k) * 3]), c.q), k < 0.03 ? [0, 0, 0] : one3);
        mb.set(mt.subarray(i * 16, i * 16 + 16), i * 16);
      });
      IT.dirty = IB.dirty = true;
    }
    spin *= Math.exp(-dt * 0.9);
    if (wheel) wheel.rotation.z -= (spin + 0.12) * dt;
    // 玻璃反光永遠在鏡頭的左上方
    if (shineG) { const l = toLocal(G.groupInv, cam); shineG.rotation.set(-0.15, Math.atan2(l[0] - G.x, l[2] - G.z) - 0.75, 0); }
  }

  return {
    /** p：這兩站各自捲進來的進度（0–1）；cam：鏡頭的世界座標 */
    tick(t: number, dt: number, pMonopoly: number, pGacha: number, cam: V3) { moved = false; monopoly(t, dt, pMonopoly, cam); gacha(t, dt, pGacha, cam); },
    rollDice,
    drawCapsule,
    /** 主執行緒寫好字的紙籤 */
    setPaper(image: ImageBitmap) { const m = mats[G.paper]; if (m && m.k === "basic") m.map = image; },
    /** 這一格有投影子的東西在動（熱氣球、轉盤一直慢慢動，不算在內：陰影每 3 格更新一次就夠） */
    busy: () => !!roll || !!walk || !!draw || moved,
  };
}

/** three.js 的 Matrix4.compose，寫進 out 的第 at 個位置 */
function compose(out: Float32Array, at: number, [px, py, pz]: V3, [x, y, z, w]: Quat, [sx, sy, sz]: V3) {
  const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  out[at] = (1 - (yy + zz)) * sx; out[at + 1] = (xy + wz) * sx; out[at + 2] = (xz - wy) * sx; out[at + 3] = 0;
  out[at + 4] = (xy - wz) * sy; out[at + 5] = (1 - (xx + zz)) * sy; out[at + 6] = (yz + wx) * sy; out[at + 7] = 0;
  out[at + 8] = (xz + wy) * sz; out[at + 9] = (yz - wx) * sz; out[at + 10] = (1 - (xx + yy)) * sz; out[at + 11] = 0;
  out[at + 12] = px; out[at + 13] = py; out[at + 14] = pz; out[at + 15] = 1;
}

/** three.js 的 PlaneGeometry(1, 1, 1, rows)：每列兩個頂點；位置之後由 unroll 填 */
function paperShape(rows: number, PW: number, PH: number): Geo {
  const v = (rows + 1) * 2, idx = new Uint16Array(rows * 6), uv = new Float32Array(v * 2);
  for (let iy = 0; iy <= rows; iy++) for (let ix = 0; ix <= 1; ix++) { const i = iy * 2 + ix; uv[i * 2] = ix; uv[i * 2 + 1] = 1 - iy / rows; }
  for (let iy = 0; iy < rows; iy++) {
    const a = iy * 2, b = (iy + 1) * 2, c = (iy + 1) * 2 + 1, d = iy * 2 + 1;
    idx.set([a, b, d, b, c, d], iy * 6);
  }
  return { v, i: rows * 6, min: [-PW / 2 - 0.1, -PH - 0.5, -0.1], max: [PW / 2 + 0.1, PH + 0.5, 1], big: false, flat: true, pos: 0, nor: 0, idx: 0, version: 0, arrays: { pos: new Uint16Array(v * 3), nor: null, idx, uv } };
}
