// 九九乘法在首頁世界裡的地方：牧場。a × b 就是圍欄裡每排 a 隻、有 b 排的羊；換題時多的羊回穀倉、少的從穀倉跑進來。
import * as THREE from "three";
import { blob } from "@/components/home/islands/look";
import { folk } from "@/components/home/islands/folk";
import { clamp, mix, smooth } from "@/components/home/islands/models";
import { BRAND } from "@/lib/design-tokens";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";

const LAND = 0.7, MAX = 81, DEG = Math.PI / 180;
/** 排內的間距比排跟排之間小，看起來才是一排一排的 */
const COL = 1.92, ROW = 2.42, SIZE = 0.74;
/** 圍欄靠右邊的門固定不動，寬往左長、深往前後長。右邊多留一條走道給進出的羊 */
const RIGHT = 10.2, MID = 1.6, AISLE = 1.5, SIDE = 0.75, FRONT = 1.05, GATE = 1.35;
const POST = 2.1, POSTS = 64, RAILS = 12;
/** 羊站好時側著身、露出臉；0 是朝右，-π/2 是正對鏡頭 */
const REST = -0.8;
/** 整群 1.2 秒內站定 */
const WAVE = 0.22, RUN = 0.92, SLIDE = 0.7, HOP = 0.42;
/** 練習時的俯角；直的畫面（手機）再高一點 */
const EL = 47, EL_TALL = 54;
const BARN = { x: 17, z: -1.6, turn: -0.66 };

const penOf = (a, b) => ({ w: a * COL + SIDE + AISLE, d: b * ROW + FRONT * 2 });
const LOOSE = penOf(8, 5);
/** 沒有排列圖時散開吃草的羊：固定 13 隻，跟題目無關 */
const GRAZERS = [[-6.6, -3.4], [-4.3, -4.6], [-1.6, -3.2], [1.4, -4.4], [4.6, -3], [-7, .3], [-3.8, -.6], [.4, .2], [3.3, .6], [6.2, -.6], [-5.4, 3.7], [-1.4, 3.9], [3.4, 4.1]]
  .map(([x, z], i) => ({ x, z: MID + z, turn: -1.6 + Math.sin(i * 2.4) * 1.5, graze: i % 4 === 1 ? 0 : 1 }));

function board(width, height) {
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
  const map = new THREE.CanvasTexture(canvas); map.anisotropy = 8;
  return { c: canvas.getContext("2d"), map, width, height };
}

/** 木牌：數字比字大一號 */
function paintSign({ c, width, height }, [before, n, after]) {
  c.clearRect(0, 0, width, height);
  c.fillStyle = "#fffaf0"; c.beginPath(); c.roundRect(0, 0, width, height, 44); c.fill();
  c.fillStyle = BRAND.ink; c.textBaseline = "middle"; c.textAlign = "left";
  const runs = [[before, 120], [`${n}`, 176], [after, 120]], gap = 18;
  const wide = runs.map(([text, px]) => ((c.font = `900 ${px}px ${CANVAS_FAMILY}`), c.measureText(text).width));
  let x = (width - wide.reduce((s, w) => s + w, gap * 2)) / 2;
  runs.forEach(([text, px], i) => { c.font = `900 ${px}px ${CANVAS_FAMILY}`; c.fillText(text, x, height / 2 + 6); x += wide[i] + gap; });
}

/** 穀倉：石牆、紅色折線屋頂、開著的雙扇門。羊從這裡進出 */
function barn(K, g, team) {
  const { m, mesh, slab, box, cyl } = K, o = new THREE.Group(); o.position.set(BARN.x, 0, BARN.z); o.rotation.y = BARN.turn; g.add(o);
  const wall = m(team.stone, { top: team.stoneTop, brick: true }), trim = m(team.stoneTop), roof = m("#e2583a"), ridge = m("#d8432a"), dark = m("#4a3028"), gold = m("#f2c14e");
  const add = (geo, mat, x, y, z, to = o) => mesh(geo, mat, to, x, y, z), W = 3.4, D = 4, H = 3.5;
  const path = (points, S = THREE.Shape) => { const s = new S(); points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
  const arch = (w, h, S = THREE.Shape) => { const s = new S(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.closePath(); return s; };
  const relief = (s, d, mat, x, y, z, to) => add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 }), mat, x, y, z, to);
  add(slab(W * 2 + 0.7, D * 2 + 0.7, 0.4, 0.4), trim, 0, 0, 0);
  // 山牆挖出真的門洞，羊才走得出來
  const gable = path([[-W, 0], [W, 0], [W, H], [W * 0.62, H + 1.75], [0, H + 2.9], [-W * 0.62, H + 1.75], [-W, H]]); gable.holes.push(arch(2.7, 3.1, THREE.Path));
  relief(gable, 0.4, wall, 0, 0.4, D - 0.4); add(new THREE.BoxGeometry(W * 2, H, 0.4), wall, 0, 0.4 + H / 2, -D + 0.2);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.4, H, D * 2), wall, s * (W - 0.2), 0.4 + H / 2, 0);
  add(new THREE.BoxGeometry(W * 2 - 0.8, 0.1, D * 2 - 1), dark, 0, 0.42, 0); add(new THREE.BoxGeometry(W * 2 - 0.8, H, 0.1), dark, 0, 2, 0.6);
  // 屋頂是一片有厚度的折板，屋脊與三道壓條
  const over = 0.55, up = (k) => [[-W - over, H - 0.5 + k], [-W * 0.66 - k * 0.2, H + 1.95 + k * 0.7], [0, H + 3.15 + k], [W * 0.66 + k * 0.2, H + 1.95 + k * 0.7], [W + over, H - 0.5 + k]];
  const plank = (k0, k1, d, mat, z) => relief(path([...up(k0), ...up(k1).reverse()]), d, mat, 0, 0.4, z);
  plank(0, 0.42, D * 2 + 1.1, roof, -D - 0.55); for (const z of [-D - 0.6, -1.5, 1.2, D + 0.28]) plank(0.3, 0.56, 0.32, ridge, z);
  cyl(0.2, 0.2, D * 2 + 1.3, "#d8432a", o, 0, H + 3.95, 0, 10).rotation.x = Math.PI / 2;
  // 門框與兩片打開的門
  const frame = arch(3.3, 3.5); frame.holes.push(arch(2.7, 3.1, THREE.Path)); relief(frame, 0.2, trim, 0, 0.4, D);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Group(); leaf.position.set(s * 1.75, 0.45, D + 0.2); leaf.rotation.y = s * -0.42; o.add(leaf);
    const at = (x) => s * x;
    box(1.4, 2.7, 0.16, "#a8744c", leaf, at(0.72), 1.4, 0); for (const y of [0.25, 1.4, 2.55]) box(1.4, 0.24, 0.1, team.stoneTop, leaf, at(0.72), y, 0.12);
    for (const y of [0.82, 1.98]) box(1.5, 0.18, 0.08, team.stoneTop, leaf, at(0.72), y, 0.12).rotation.z = s * 0.66;
  }
  // 閣樓的窗、探出來的草、吊草的滑輪
  relief(arch(1.7, 1.9), 0.16, trim, 0, 4.35, D); relief(arch(1.25, 1.55), 0.1, dark, 0, 4.45, D + 0.1);
  const straw = add(blob(3, 2, 0.12), gold, 0, 4.72, D + 0.2); straw.scale.set(0.58, 0.32, 0.4);
  box(0.2, 0.2, 1.5, "#a8744c", o, 0, 6.35, D + 0.6); cyl(0.2, 0.2, 0.14, "#3b4560", o, 0, 6.1, D + 1.15, 12).rotation.z = Math.PI / 2; cyl(0.03, 0.03, 0.7, "#3b4560", o, 0, 5.75, D + 1.15, 6);
  // 側牆的窗，與門邊的燈
  for (const z of [-2, 1.4]) { box(0.12, 1.3, 1.3, team.stoneTop, o, W + 0.02, 2.4, z); box(0.1, 0.95, 0.95, "#4a3028", o, W + 0.08, 2.4, z); box(0.1, 0.95, 0.12, team.stoneTop, o, W + 0.12, 2.4, z); box(0.1, 0.12, 0.95, team.stoneTop, o, W + 0.12, 2.4, z); }
  for (const s of [-1, 1]) { box(0.1, 0.1, 0.5, "#3b4560", o, s * 2.4, 3.5, D + 0.2); add(new THREE.SphereGeometry(0.24, 12, 10), m("#ffe1a0", { top: "#fff3cf", right: "#ffd27a" }), s * 2.4, 3.22, D + 0.42); cyl(0.04, 0.16, 0.12, "#3b4560", o, s * 2.4, 3.48, D + 0.42, 10); }
  // 屋脊上的小通風亭與風向標
  box(1.5, 1.6, 1.5, team.stoneTop, o, 0, H + 4.2, -0.6); add(slab(1.9, 1.9, 0.2, 0.12), trim, 0, H + 5, -0.6); for (const y of [4.45, 4.75]) { box(0.95, 0.14, 1.56, "#4a3028", o, 0, H + y, -0.6); box(1.56, 0.14, 0.95, "#4a3028", o, 0, H + y, -0.6); }
  add(new THREE.CylinderGeometry(0.06, 1.42, 1.1, 4).rotateY(Math.PI / 4), roof, 0, H + 5.74, -0.6); cyl(0.05, 0.05, 1.3, "#3b4560", o, 0, H + 6.8, -0.6, 8);
  box(1.5, 0.12, 0.08, "#3b4560", o, 0, H + 7.1, -0.6); add(new THREE.ConeGeometry(0.2, 0.42, 4).rotateZ(-Math.PI / 2), m("#3b4560"), 0.85, H + 7.1, -0.6); add(new THREE.IcosahedronGeometry(0.16, 1), gold, 0, H + 7.5, -0.6);
  return o;
}

/** 牧場裡的東西：草捆、飼料槽、水槽、牛奶罐、叉子。都放在圍欄長到最大也碰不到的地方 */
function yard(K, g) {
  const { m, mesh, box, rbox, cyl } = K, gold = m("#f2c14e");
  const at = (x, z, turn = 0, y = 0) => { const o = new THREE.Group(); o.position.set(x, y, z); o.rotation.y = turn; g.add(o); return o; };
  const bale = (x, z, turn, y = 0) => {
    const o = at(x, z, turn, y + 1.02), roll = (r, l, c) => { cyl(r, r, l, c, o, 0, 0, 0, 24).rotation.x = Math.PI / 2; };
    roll(1.02, 1.5, "#f2c14e"); for (const [r, c] of [[0.8, "#f2a52e"], [0.6, "#f2c14e"], [0.36, "#f2a52e"], [0.16, "#f2c14e"]]) roll(r, 1.5 + (1 - r) * 0.1, c);
    for (const z of [-0.42, 0.42]) { const band = mesh(new THREE.TorusGeometry(1.02, 0.045, 6, 28), m("#a8744c"), o, 0, 0, z); band.castShadow = false; }
  };
  bale(13.4, 7.6, 0.35); bale(15.7, 6.9, 0.35); bale(14.5, 7.3, 0.35, 1.72); bale(17.4, 9.4, -0.7);
  // 靠在草捆上的叉子
  const fork = at(12.2, 8.9, 0.5); fork.rotation.z = -0.32; cyl(0.07, 0.07, 3, "#a8744c", fork, 0, 1.9, 0, 8); box(0.8, 0.1, 0.1, "#3b4560", fork, 0, 0.5, 0); for (const x of [-0.36, 0, 0.36]) box(0.08, 0.6, 0.08, "#3b4560", fork, x, 0.22, 0);
  // 飼料槽：兩個叉腳、斜板、堆起來的草
  const trough = at(12.9, 12.2, 0.12);
  for (const x of [-1.5, 1.5]) for (const s of [-1, 1]) box(0.2, 1.5, 0.2, "#935d40", trough, x, 0.62, s * 0.32).rotation.x = s * -0.5;
  for (const s of [-1, 1]) box(3.9, 0.95, 0.16, "#a8744c", trough, 0, 1.02, s * 0.62).rotation.x = s * 0.5; box(3.9, 0.16, 0.8, "#935d40", trough, 0, 0.66, 0); for (const x of [-1.95, 1.95]) box(0.16, 0.95, 1.3, "#c58a5f", trough, x, 1.04, 0);
  for (const [x, s] of [[-1, 0.8], [0.1, 1], [1.1, 0.78]]) mesh(blob(x + 4, 2, 0.12), gold, trough, x, 1.2, 0).scale.set(s, 0.42 * s, 0.6);
  // 接水的石槽
  const well = at(18.6, 5.2, -0.5); rbox(3, 1, 1.5, 0.16, "#cdc6dd", well, 0, 0.5, 0); box(2.6, 0.06, 1.1, "#7fc4e8", well, 0, 0.99, 0); box(0.3, 2, 0.3, "#a8744c", well, -1.1, 1, -1); cyl(0.09, 0.09, 0.8, "#3b4560", well, -1.1, 1.75, -0.6, 8).rotation.x = Math.PI / 2;
  // 牛奶罐
  const can = new THREE.LatheGeometry([[0, 0], [0.42, 0], [0.44, 0.08], [0.44, 0.86], [0.24, 1.16], [0.24, 1.32], [0.32, 1.36], [0.32, 1.46], [0, 1.52]].map(([r, y]) => new THREE.Vector2(r, y)), 18);
  for (const [x, z] of [[18.1, 1.9], [19.2, 2.5], [18.5, 3.1]]) { mesh(can, m("#cdc6dd"), g, x, 0, z); cyl(0.46, 0.46, 0.1, "#4a86c9", g, x, 0.7, z, 18); }
  // 牧場後面的長圍欄
  for (let i = 0; i <= 11; i++) { cyl(0.17, 0.2, 1.7, "#a8744c", g, -11.4 + i * 1.95, 0.85, -13, 8); if (i < 11) for (const y of [0.62, 1.2]) box(1.95, 0.24, 0.12, "#c58a5f", g, -10.42 + i * 1.95, y, -12.9); }
}

export function farmPlace({ K, g, F, theme, still, redraw, picture }) {
  const { m, mesh, rbox, cyl, box } = K, team = theme.teams.red, people = theme.people;
  barn(K, g, team); yard(K, g);
  // 門口踩出來的土路
  for (const [x, z, w, d, turn] of [[12, 1.9, 3.2, 1.5, 0.1], [14.2, 3.4, 2.4, 1.7, 0.5]]) { const o = mesh(blob(2, 2, 0.08), m(theme.ground.sand, { top: theme.ground.sand }), g, x, 0, z); o.scale.set(w, 0.03, d); o.rotation.y = turn; o.castShadow = false; }

  // 空著的草地：顏色不同的地面，圍欄長過來時蓋在地板下面
  for (const [x, z, w, d, i] of [[-5.4, -4.6, 3.4, 1.8, 0], [-1.4, 5.6, 3, 1.5, 1], [-8.6, 3.2, 2, 2.6, 1], [2.4, -5.6, 2.2, 1.2, 0]]) { const c = i ? theme.ground.sand : theme.ground.moss, o = mesh(blob(x, 2, 0.08), m(c, { top: c }), g, x, -0.01, z); o.scale.set(w, 0.03, d); o.castShadow = false; }

  // ---------- 圍欄 ----------
  const pen = new THREE.Group(); g.add(pen);
  const floor = mesh(new THREE.BoxGeometry(1, 0.06, 1), m("#5fb088", { top: "#5fb088" }), pen, 0, 0, MID); floor.castShadow = false;
  const lanes = K.C.inst(new THREE.BoxGeometry(1, 0.05, 1), m("#76c49f", { top: "#76c49f" }), 9, pen); lanes.castShadow = false;
  const post = K.mergeGeos([new THREE.CylinderGeometry(0.17, 0.2, 1.42, 10).translate(0, 0.71, 0), new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.4, 0)]);
  const posts = K.C.inst(post, m("#a8744c"), POSTS, pen), rails = K.C.inst(new THREE.BoxGeometry(1, 1, 1), m("#c58a5f"), RAILS, pen);
  for (const im of [lanes, posts, rails]) im.frustumCulled = false;
  // 門柱與往外開的門
  for (const s of [-1, 1]) { rbox(0.46, 1.9, 0.46, 0.08, "#935d40", g, RIGHT, 0.95, MID + s * GATE); mesh(new THREE.SphereGeometry(0.26, 14, 10), m("#f2c14e"), g, RIGHT, 2.02, MID + s * GATE); }
  const gate = new THREE.Group(); gate.position.set(RIGHT, 0, MID - GATE + 0.2); g.add(gate);
  const span = GATE * 2 - 0.5; for (const y of [0.42, 0.86, 1.3]) box(0.14, 0.22, span, "#c58a5f", gate, 0, y, span / 2 + 0.05); for (const z of [0.12, span]) box(0.18, 1.2, 0.2, "#a8744c", gate, 0, 0.86, z); { const brace = box(0.1, 0.18, Math.hypot(span, 0.88), "#a8744c", gate, 0.08, 0.86, span / 2 + 0.05); brace.rotation.x = Math.atan2(0.88, span); }

  // ---------- 木牌：往後仰一點，正對鏡頭 ----------
  const sign = (w, h, px, stand) => {
    const o = new THREE.Group(), face = new THREE.Group(), art = board(px, 208); pen.add(o); o.add(face); face.position.y = stand ? 1.75 : 1.05; face.rotation.x = -0.5;
    if (stand) for (const s of [-1, 1]) cyl(0.12, 0.14, 1.9, "#935d40", o, s * w * 0.32, 0.95, -0.12, 8);
    rbox(w, h, 0.22, 0.12, "#a8744c", face, 0, 0, 0);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.34, h - 0.34), picture(art.map)); plate.position.z = 0.13; plate.receiveShadow = true; face.add(plate);
    for (const x of [-1, 1]) cyl(0.07, 0.07, 0.08, "#3b4560", face, x * (w / 2 - 0.09), 0, 0.12, 8).rotation.x = Math.PI / 2;
    return { root: o, art, w };
  };
  const across = sign(4.6, 1.6, 640, false), down = sign(3.7, 1.6, 505, true);

  // ---------- 草叢與小花：圍欄長過來就收起來 ----------
  const tuftGeo = K.mergeGeos([[-0.16, 0.34, 0.3], [0, 0.5, 0], [0.17, 0.36, -0.3]].map(([x, h, lean]) => new THREE.ConeGeometry(0.09, h, 5).translate(0, h / 2, 0).rotateZ(lean).translate(x, 0, 0)));
  const TUFTS = []; for (let i = 0; i < 54; i++) { const r = (n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); }; TUFTS.push([-13 + r(1) * 22, -10.4 + r(2) * 26, 0.7 + r(3) * 0.6, r(4) * 3]); }
  const tufts = K.C.inst(tuftGeo, m("#4ea381", { top: "#57ad7b", right: "#4ea381" }), TUFTS.length, pen); tufts.frustumCulled = false; tufts.castShadow = false;
  const stones = K.C.inst(new THREE.DodecahedronGeometry(0.4, 0).scale(1.3, 0.8, 1), m("#b9b1d4"), 18, pen); stones.frustumCulled = false;

  const FACE = -Math.PI / 2;
  // 牧羊人拿著拐杖站在門邊，草捆旁邊有個來幫忙的孩子
  F.person([12.1, 0, 4.9], FACE - 0.35, { coat: people.blue, scarf: people.red, skin: "#e2aa84", cap: people.yellow });
  F.person([16.2, 0, 9.9], FACE - 0.4, { coat: people.orange, scarf: people.forest, skin: "#a66f4c", cap: people.night, size: 0.74, pose: "up" });
  const crook = new THREE.Group(); crook.position.set(13.25, 0, 5.3); g.add(crook); cyl(0.07, 0.08, 3, "#935d40", crook, 0, 1.5, 0, 8); mesh(new THREE.TorusGeometry(0.34, 0.07, 8, 16, Math.PI * 1.25), m("#935d40"), crook, -0.34, 3, 0).rotation.z = -0.1;
  F.duck([-15.8, -0.85, 5], FACE + 0.4); F.duck([-15.2, -0.85, 8], FACE - 0.2, 0.72);

  // ---------- 羊群：姿勢自己給，沒上場的不畫 ----------
  const field = new THREE.Group(); field.scale.setScalar(LAND); g.add(field);
  const crowd = folk(K, field), sheep = [];
  for (let i = 0; i < MAX; i++) { crowd.sheep([0, 0, 0], REST, { size: SIZE * (1 + Math.sin(i * 5.3) * 0.035) }); sheep.push({ on: false, x: 0, z: 0, turn: REST, graze: 0, lift: 0, pace: 0, stride: 0, slot: null, run: null, seed: i * 1.7 }); }
  const { actors, sets } = crowd.build();
  const door = (back) => { const c = Math.cos(BARN.turn), s = Math.sin(BARN.turn), z = 4 - back; return [BARN.x + s * z, BARN.z + c * z]; };

  function draw(t) {
    let n = 0;
    sheep.forEach((s, i) => {
      if (!s.on) return;
      const a = actors[i], nod = live && !s.run && !still ? THREE.MathUtils.smoothstep(Math.sin(t * 0.5 + s.seed), 0.55, 0.8) : 0, graze = Math.max(s.graze, nod * 0.9);
      a.root.position.set(s.x / LAND, 0, s.z / LAND); a.root.rotation.y = s.turn + Math.sin(s.seed * 3) * 0.07;
      a.body.position.y = s.lift; a.body.rotation.z = s.pace * Math.sin(s.stride * 2) * 0.06;
      a.neck.rotation.z = -graze * 0.95 + (live && !still ? Math.sin(t * 5 + s.seed) * 0.05 * graze : 0); a.neck.position.y = 1.92 - graze * 0.55;
      a.legs.forEach((leg, k) => { leg.rotation.z = [1, -1, -1, 1][k] * 0.7 * Math.sin(s.stride) * s.pace + [0.06, -0.1, 0.12, -0.04][k] * (1 - s.pace); });
      a.root.updateMatrixWorld(true);
      for (const { im, list } of sets) { const per = list.length / MAX; for (let k = 0; k < per; k++) im.setMatrixAt(n * per + k, list[i * per + k].o.matrixWorld); }
      n++;
    });
    for (const { im, list } of sets) { im.count = (n * list.length) / MAX; im.instanceMatrix.needsUpdate = true; }
  }

  const run = (s, points, end, at, wait, secs) => {
    // 轉角磨圓兩次，跑起來才不會像走棋盤
    let path = [[s.x, s.z], ...points];
    for (let k = 0; k < 2; k++) path = path.flatMap((p, i) => (i === 0 || i === path.length - 1 ? [p] : [[mix(p[0], path[i - 1][0], 0.25), mix(p[1], path[i - 1][1], 0.25)], [mix(p[0], path[i + 1][0], 0.25), mix(p[1], path[i + 1][1], 0.25)]]));
    const far = [0]; for (let i = 1; i < path.length; i++) far.push(far[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    s.run = { path, far, end, start: at + wait, secs, from: s.turn, slide: points.length === 1 };
  };
  /** 跑到哪裡了；回傳是否還在跑 */
  function trot(s, t) {
    const { path, far, end, start, secs, from } = s.run, k = clamp((t - start) / secs), all = far[far.length - 1];
    if (k <= 0) return true;
    const go = s.run.slide ? smooth(k) : 1 - (1 - k) ** 2, gone = go * all; let i = 1; while (i < far.length - 1 && far[i] < gone) i++;
    const u = clamp((gone - far[i - 1]) / Math.max(1e-6, far[i] - far[i - 1])), [p, q] = [path[i - 1], path[i]];
    s.x = mix(p[0], q[0], u); s.z = mix(p[1], q[1], u);
    if (k >= 1) { s.run = null; s.pace = s.lift = 0; Object.assign(s, end); return false; }
    // 走得遠的才轉身，只挪一兩格的側著身就過去了
    const near = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)), face = all > 3.4 ? near(from, Math.atan2(-(q[1] - p[1]), q[0] - p[0])) : from;
    s.turn = mix(mix(from, face, clamp(k * 8)), near(face, end.turn), smooth((k - 0.74) / 0.26));
    s.pace = Math.min(1, k * 8, (1 - k) * 4); s.stride = (gone / LAND) * 1.5; s.lift = Math.abs(Math.sin(s.stride)) * 0.4 * s.pace; s.graze = 0;
    return true;
  }

  // ---------- 狀態 ----------
  let live = true, shown = "", size = null, grow = null, open = 0, hopAt = -9, moving = false;
  const shots = { setup: { f: [6, 1.5, 0], w: 30, h: 17, el: 33, az: -20, sway: 6 }, play: { f: [0, 0.6, MID], w: 20, h: 14, el: EL, az: 0, tall: { w: 20, h: 14, el: EL_TALL } } };
  const spot = new THREE.Matrix4(), q0 = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
  const put = (im, i, x, y, z, w = 1, h = 1, d = 1) => im.setMatrixAt(i, spot.compose(pos.set(x, y, z), q0, scl.set(w, h, d)));

  /** 圍欄、地面、木牌、草叢都跟著欄位的寬深 */
  function layPen({ w, d, signs, k }, rows) {
    const L = RIGHT - w, B = MID - d / 2, T = MID + d / 2, cx = RIGHT - w / 2; let p = 0, r = 0;
    floor.position.set(cx, 0.01, MID); floor.scale.set(w, 1, d);
    for (let i = 0; i < 9; i++) { const on = i < rows; put(lanes, i, cx, 0.03, MID + (i - (rows - 1) / 2) * ROW + 0.1, on ? w - 0.7 : 0, on ? 1 : 0, on ? ROW * 0.62 : 0); }
    const line = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / POST)), alongX = z0 === z1;
      for (let i = 0; i <= n && p < POSTS; i++) put(posts, p++, mix(x0, x1, i / n), 0, mix(z0, z1, i / n));
      for (const y of [0.52, 1.06]) put(rails, r++, (x0 + x1) / 2, y, (z0 + z1) / 2, alongX ? len : 0.13, 0.24, alongX ? 0.13 : len);
    };
    line(L, B, RIGHT, B); line(L, T, RIGHT, T); line(L, B, L, T); line(RIGHT, B, RIGHT, MID - GATE); line(RIGHT, MID + GATE, RIGHT, T);
    posts.count = p; rails.count = r;
    TUFTS.forEach(([x, z, s, turn], i) => { const hid = signs > 0.5 ? x > L - 0.6 && z > B - 0.6 && z < T + 0.8 : Math.min(Math.abs(z - T), Math.abs(z - B), Math.abs(x - L)) < 0.5; tufts.setMatrixAt(i, spot.makeRotationY(turn).scale(scl.setScalar(hid ? 0 : s)).setPosition(x, 0, z)); });
    for (let i = 0; i < stones.count; i++) { const [x, z, s, turn] = TUFTS[i * 3], sx = x + 1.1, hid = sx > L - 0.8 && z > B - 0.8 && z < T + 0.8; stones.setMatrixAt(i, spot.makeRotationY(turn * 2).scale(scl.setScalar(hid ? 0 : s * 0.8)).setPosition(sx, 0.12, z + 0.5)); }
    for (const im of [lanes, posts, rails, tufts, stones]) im.instanceMatrix.needsUpdate = true;
    across.root.scale.setScalar(k * signs); across.root.position.set(cx, 0, T + 0.26);
    down.root.scale.setScalar(k * signs); down.root.position.set(L - (down.w / 2) * k - 0.3, 0, MID + 0.5);
  }

  /** 這麼大的羊圈要怎麼框：羊圈加兩塊木牌置中，小的拉近、大的退遠。地面的深度照仰角壓扁，再加上羊與木牌的高度 */
  function frame({ w, d }, signs) {
    const high = (el, extra) => Math.max(9.4, d * Math.sin(el * DEG) + 1.8 * Math.cos(el * DEG) + extra), h = high(EL, 2.2), k = clamp(h / 17, 0.68, 1.22);
    const post = signs * (down.w * k + 0.3), L = RIGHT - w - post;
    return { w, d, signs, k, h, tall: high(EL_TALL, 2.6), wide: w + post + 1.4, x: RIGHT - (w + post) / 2, sx: mix(L, BARN.x + 3.6, 0.5), sw: BARN.x + 8 - L };
  }
  function aim({ h, tall, wide, x, sx, sw }) {
    Object.assign(shots.play, { f: [x, 0.6, MID + 0.5], w: wide, h, tall: { w: wide, h: tall, el: EL_TALL } });
    shots.setup.f = [sx, 1.4, 0.6]; shots.setup.w = Math.max(30, sw);
  }

  /** 換成這一題的羊：留得住的挪位子，多的回穀倉，少的從穀倉跑進來 */
  function arrange({ a, b, show }, jump) {
    const now = performance.now() / 1000, to = show ? penOf(a, b) : LOOSE, L = RIGHT - to.w, B = MID - to.d / 2;
    const slots = show ? Array.from({ length: a * b }, (_, i) => { const c = i % a, r = Math.floor(i / a); return { c, r: r * 2 - (b - 1), x: L + SIDE + (c + 0.5) * COL, z: B + FRONT + (r + 0.5) * ROW, turn: REST, graze: 0 }; }) : GRAZERS.map((s, i) => ({ ...s, x: s.x + RIGHT - LOOSE.w / 2 - 0.4, c: i, r: 99 }));
    // 同一排同一欄的羊優先留在原位附近；排數奇偶不同時往前半格
    const free = new Set(slots), idle = [];
    for (const s of sheep) {
      if (!s.on || s.leaving) continue;
      const hit = s.slot && [...free].find((t) => t.c === s.slot.c && (t.r === s.slot.r || t.r === s.slot.r + 1));
      if (hit) { free.delete(hit); s.next = hit; } else idle.push(s);
    }
    const lane = RIGHT - AISLE / 2 + 0.15, end = ({ x, z, turn, graze }) => ({ x, z, turn, graze });
    for (const s of sheep) if (s.next) { const t = s.next; s.next = null; s.slot = t; if (jump) Object.assign(s, end(t), { run: null }); else if (Math.hypot(t.x - s.x, t.z - s.z) > 0.02 || s.run) run(s, [[t.x, t.z]], end(t), now, 0, SLIDE); }
    const byGate = (p) => Math.abs(p.z - MID) + (RIGHT - p.x), secs = (len) => clamp(0.4 + len * 0.02, 0.5, RUN);
    idle.sort((p, q) => byGate(p) - byGate(q)).forEach((s, i) => {
      s.slot = null;
      if (jump) { s.on = false; return; }
      s.leaving = true; run(s, [[lane, s.z], [lane, MID], [RIGHT + 1.4, MID], door(0), door(2.4)], { on: false, leaving: false }, now, (WAVE * i) / idle.length, secs(byGate(s) + 6));
    });
    const inside = door(2.4), come = [...free].sort((p, q) => byGate(q) - byGate(p));
    come.forEach((t, i) => {
      // 穀倉裡沒有羊了，就叫還在路上的回頭
      const back = sheep.find((x) => !x.on), s = back ?? sheep.find((x) => x.leaving); if (!s) return;
      s.on = true; s.slot = t; s.leaving = false;
      if (jump) { Object.assign(s, end(t), { run: null, lift: 0, pace: 0 }); return; }
      const home = [[lane, t.z], [t.x, t.z]];
      if (!back) { run(s, s.x > RIGHT ? [[lane, MID], ...home] : home, end(t), now, 0, secs(byGate(t) + 6)); return; }
      Object.assign(s, { x: inside[0], z: inside[1], turn: Math.PI + 0.9, graze: 0 });
      run(s, [door(0), [RIGHT + 1.4, MID], [lane, MID], ...home], end(t), now, (WAVE * i) / come.length, secs(byGate(t) + 6));
    });
    const next = frame(to, show ? 1 : 0);
    if (jump || !size) { size = next; grow = null; layPen(size, show ? b : 0); aim(size); } else grow = { from: { ...size }, to: next, at: now, rows: show ? b : 0 };
    if (!show) return;
    const text = [["每排", a, "隻"], ["有", b, "排"]], key = shown;
    const write = () => { if (shown !== key) return; [across, down].forEach((s, i) => { paintSign(s.art, text[i]); s.art.map.needsUpdate = true; }); redraw(); };
    write(); loadCanvasFont("900 60px", "0123456789每排隻有").then(write, () => {});
  }

  return {
    moving: [pen, field, gate],
    shots,
    /** state：a 每排幾隻、b 有幾排、show 要不要排列圖、live 設定頁的羊會低頭吃草 */
    set(state) {
      live = state.live;
      const key = `${state.a}|${state.b}|${state.show}`;
      if (key === shown || (!state.show && shown.endsWith("false"))) return;
      const first = shown === ""; shown = key;
      arrange(state, first || still); moving = true;
    },
    cheer() { hopAt = performance.now() / 1000; moving = true; },
    tick(t, dt) {
      if (!moving && !(live && !still)) return false;
      let busy = false;
      if (grow) { const k = smooth((t - grow.at) / SLIDE), { from, to } = grow; size = Object.fromEntries(Object.keys(to).map((key) => [key, mix(from[key], to[key], k)])); layPen(size, grow.rows); aim(size); if (k >= 1) grow = null; busy = true; }
      let running = false;
      for (const s of sheep) {
        if (!s.on) continue;
        if (s.run) { if (trot(s, t)) running = true; busy = true; continue; }
        // 一起跳：從左後往右前差一點點，半秒內落地
        const u = (t - hopAt - ((s.slot?.c ?? 0) % 9) * 0.012) / HOP; s.lift = u > 0 && u < 1 ? u * (1 - u) * 5.6 : 0; s.pace = 0;
        if (u < 1) busy = true;
      }
      const swing = running ? 1 : 0; open += (swing - open) * (1 - Math.exp(-dt * 20)); if (Math.abs(swing - open) > 0.01) busy = true; else open = swing;
      gate.rotation.y = open * 1.75;
      draw(t); moving = busy;
      return busy;
    },
  };
}
