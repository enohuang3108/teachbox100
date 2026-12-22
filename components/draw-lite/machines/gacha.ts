// 扭蛋機：照 components/home/islands/models.js 的 gachaMachine（pose、unroll、shineAt、setLid）與 components/draw/engine.js 的抽一顆。
// 罩子裡的球在 lib/draw/balls.ts，紙籤上的字由主執行緒畫（words/gacha.ts）。
import { drawTime, MAX_BALLS, stirAt, wobbleAt } from "@/components/draw/layout";
import type { GachaPhase } from "@/components/draw/types";
import { createBalls, type Ball, type Balls } from "@/lib/draw/balls";
import { identity, invert, transform } from "@/lib/gl/math";
import type { Node } from "@/lib/gl/node";
import { geoOf } from "@/lib/gl/quantize";
import { quatAxisAngle, quatMul } from "@/lib/gl/quat";
import type { BasicMat, Draw } from "@/lib/gl/renderer";
import { bounce, clamp, mix, outBack, smooth } from "./ease";
import type { DrawFile, MakeMachine } from "./types";

export interface GachaMessage { type: "gacha"; count: number; total: number; phase: GachaPhase }
/** 紙籤分成幾段來捲 */
const ROWS = 40;

export const gachaMachine: MakeMachine = ({ stage, textures, still, camera, seed }) => {
  let crank: Node, capsule: Node, lid: Node, paper: Node, shine: Node, top: Draw, bottom: Draw, balls: Balls, info: DrawFile["extra"]["gacha"], version = -1;
  const toMachine = identity(), sheet = { pos: new Float32Array((ROWS + 1) * 6), k: -1 };
  let paperDraw: Draw, lids: Draw[] = [];
  let draw: { phase: GachaPhase; at: number } = { phase: "ready", at: 0 }, leaving: Ball | null = null, gone = 0, want = { count: 0, total: 0 }, dirty = false;

  /** 紙捲：攤開 k 成，還沒攤開的部分繞成一卷 */
  function unroll(k: number) {
    if (k === sheet.k) return;
    sheet.k = k;
    const { PW, PH } = info, { pos } = sheet, uv: number[] = [], idx: number[] = [];
    for (let row = 0; row <= ROWS; row++) {
      const s = (row / ROWS) * PH, flat = k * PH; let y = -s, z = 0;
      if (s > flat) { const R = 0.32, th = (s - flat) / R; y = -flat - Math.sin(th) * R; z = R - Math.cos(th) * R + th * 0.004; }
      pos.set([-PW / 2, y + (PH * k) / 2, z, PW / 2, y + (PH * k) / 2, z], row * 6);
      if (!paperDraw.geo.arrays?.uv || paperDraw.geo.version === undefined) uv.push(0, 1 - row / ROWS, 1, 1 - row / ROWS);
      if (row) { const d = row * 2; idx.push(d - 2, d, d - 1, d, d + 1, d - 1); }
    }
    const had = paperDraw.geo.version !== undefined ? paperDraw.geo : null;
    // 格子與貼圖座標不變，只送位置
    if (had) { const { idx: i, uv: t } = had.arrays!; geoOf({ pos, idx: i }, had); had.arrays!.uv = t; } else paperDraw.geo = geoOf({ pos, uv, idx: Uint16Array.from(idx) });
  }
  const hide = () => { capsule.visible = paper.visible = false; crank.rotation.z = 0; };
  /** 抽一顆的動作，s 是秒：0 轉旋鈕、0.8 掉出來、1.7 停住、1.9 掀蓋、2.1 紙籤跳出來攤開、3 攤平；left 是收掉的進度 */
  function pose(s: number, left: number) {
    const { end } = info;
    crank.rotation.z = -smooth(s / 0.9) * Math.PI * 2;
    const out = clamp((s - 0.8) / 0.9);
    capsule.visible = s > 0.8;
    capsule.position.set(0, out < 0.18 ? 2.5 : mix(2.5, end[1], bounce((out - 0.18) / 0.5)), mix(3.3, end[2], 1 - (1 - out) ** 2));
    capsule.rotation.x = out < 1 ? (1 - out) ** 2 * -7 : 0;
    capsule.scale.setScalar(1 - left || 0.001);
    lid.rotation.x = -smooth((s - 1.9) / 0.35) * 1.9;
    paper.visible = s > 2.1 && left < 1;
    unroll(0.04 + smooth((s - 2.5) / 0.5) * 0.96);
    paper.position.set(0, mix(end[1], 5.2, outBack((s - 2.1) / 0.5)), end[2] + 0.2);
    paper.scale.setScalar((0.5 + 0.5 * clamp((s - 2.1) / 0.4)) * (1 - left));
    // 紙籤轉向鏡頭（只轉 y），再往後仰一點
    const eye = transform(toMachine, camera().position);
    paper.setQuaternion(quatMul(quatAxisAngle([0, 1, 0], Math.atan2(eye[0], eye[2] - end[2])), quatAxisAngle([1, 0, 0], -0.3)));
  }
  function setLid(i: number) { const file = stage().file!; lids.forEach((d, k) => { d.mat = file.mats[file.named[`${["lidOut", "lidIn", "lidLip"][k]}${i}`]]; }); }

  /** 球的物理走一步，擺到畫面上。回傳還有沒有在動 */
  function move(dt: number, stir: number) {
    const moving = balls.step(dt, stir), n = balls.balls.length;
    if (version !== balls.version) { version = balls.version; balls.balls.forEach((b, i) => top.instances!.colors!.set(info.colors[b.color], i * 3)); top.dirty = true; }
    if (!moving) return false;
    balls.write(top.instances!.matrices); bottom.instances!.matrices.set(top.instances!.matrices);
    top.instances!.count = bottom.instances!.count = n; top.dirty = bottom.dirty = true;
    return true;
  }
  /** 場景檔裡只有一顆，換成裝得下全部的 */
  function roomFor(d: Draw) {
    const { colors } = d.instances!, tint = colors ? colors.slice(0, 3) : new Float32Array([1, 1, 1]), all = new Float32Array(MAX_BALLS * 3);
    for (let i = 0; i < MAX_BALLS; i++) all.set(tint, i * 3);
    d.instances = { count: 0, matrices: new Float32Array(MAX_BALLS * 16), colors: all }; d.bounds = undefined;
    return d;
  }
  return {
    roles: {
      crank({ node }) { crank = node; },
      capsule({ node, parent }, file) {
        info = file.extra.gacha; balls = createBalls({ GR: info.GR, CY: info.CY, r: info.r, colors: info.colors.length, seed: seed() });
        capsule = node; lid = node.getObjectByName("lid")!; lids = ["lidOut", "lidIn", "lidLip"].map((n) => node.getObjectByName(n)!.draws[0]);
        invert(toMachine, parent);
      },
      paper({ node }) { paper = node; paperDraw = node.draws[0]; paperDraw.bounds = undefined; paperDraw.castBoth = true; paperDraw.mat = { ...(paperDraw.mat as BasicMat), map: textures.slotOf("paper"), opaque: true }; },
      shine({ node }) { shine = node; },
      ballTop({ draws }) { top = roomFor(draws[0]); },
      ballBottom({ draws }) { bottom = roomFor(draws[0]); },
    },
    on: {
      gacha({ count, total, phase }: GachaMessage) {
        const now = performance.now();
        if (total !== want.total) balls.setTotal(Math.min(MAX_BALLS, total));
        const first = want.total === 0; want = { count: Math.min(MAX_BALLS, count), total };
        if (first) { balls.setCount(want.count, true); for (let i = 0; i < 240; i++) move(1 / 60, 0); dirty = true; }
        if (phase === draw.phase) return;
        if (phase === "ready") { gone = draw.phase === "revealed" ? now : 0; leaving = null; if (!gone) hide(); }
        if (phase === "rolling") { gone = 0; leaving = balls.lowest(); setLid(leaving?.color ?? 0); }
        draw = { phase, at: now }; dirty = true;
      },
    },
    step({ now, dt }) {
      let busy = dirty; dirty = false;
      const ms = now - draw.at;
      if (draw.phase !== "ready") {
        const s = drawTime(draw.phase, ms, still());
        pose(s, 0); busy = true;
        capsule.rotation.z = draw.phase === "waiting" && !still() ? wobbleAt(ms) : 0;
        if (leaving && s > 0.45) { balls.remove(leaving); leaving = null; }
      } else if (gone) {
        const g = still() ? 1 : clamp((now - gone) / 350);
        pose(3.2, smooth(g)); busy = true;
        if (g === 1) { gone = 0; hide(); }
      }
      if (!leaving) balls.setCount(want.count);
      return move(Math.max(dt, 0.004), draw.phase === "rolling" && !still() ? stirAt(ms) : 0) || busy;
    },
    /** 玻璃反光永遠在鏡頭的左上方 */
    follow(_, { position }) { const [x, , z] = transform(toMachine, position); shine.rotation.set(-0.15, Math.atan2(x, z) - 0.75, 0); return false; },
  };
};
