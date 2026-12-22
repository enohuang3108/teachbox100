// 認識新臺幣在首頁世界裡的地方：城堡石階上的錢幣展。前排四枚大硬幣插在木座上，後面兩層是撐在畫架上的五張鈔票。
// 座標是 ctx.g 的：地面 y=0、正面朝 +z；人 3.2 高。
import * as THREE from "three";
import { COIN_THICK, MONEY as SIZE, NOTE_THICK, moneyMint } from "@/components/coin/money3d";
import { smooth } from "@/components/home/islands/models";
import { BRAND } from "@/lib/design-tokens";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";
import { MONEY, isBill } from "@/lib/coin/introduction";

const PI = Math.PI, UP = PI / 2;
/** 三層石階：地面的高度、那一層前緣的 z、寬 */
const FLOOR = [1, 6.3, 10.9], FRONT = [8.7, 1.5, -3.1], WIDE = [27.4, 26.8, 19];
/** 硬幣照真的直徑、鈔票照真的長度（mm）；兩邊各用各的比例，硬幣才看得清楚 */
const MM = { 1: 20, 5: 22, 10: 26, 50: 28, 100: 145, 200: 150, 500: 155, 1000: 160, 2000: 165 }, COIN = 4.1 / 28, BILL = 3.55 / 70;
/** [x, 第幾層] */
const SPOT = { 1: [-9.3, 0], 5: [-3.2, 0], 10: [3.1, 0], 50: [9.4, 0], 100: [-8.7, 1], 200: [0, 1], 500: [8.7, 1], 1000: [-4.45, 2], 2000: [4.55, 2] };
/** 硬幣座的 z、鈔票離那一層前緣多遠、錢的下緣離地多高 */
const COIN_Z = 4.4, COIN_Y = 1.7, BILL_BACK = 1.9, BILL_Y = 1.55, LEAN = 0.16;
const FLIP = 0.8;

/** 面額牌：奶油色的牌子、深色的大字 */
function plate(text, w, h, picture, redraw) {
  const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = Math.round((512 * h) / w);
  const c = canvas.getContext("2d"), map = new THREE.CanvasTexture(canvas); map.anisotropy = 8;
  const draw = () => {
    c.fillStyle = "#fffaf0"; c.fillRect(0, 0, 512, canvas.height);
    c.fillStyle = BRAND.ink; c.textAlign = "center"; c.textBaseline = "alphabetic";
    let size = canvas.height * 0.92;
    do { size *= 0.97; c.font = `900 ${size}px ${CANVAS_FAMILY}`; } while (c.measureText(text).width > 476);
    c.fillText(text, 256, canvas.height / 2 + size * 0.36);
    map.needsUpdate = true; redraw();
  };
  draw(); loadCanvasFont("900 60px", text).then(draw, () => {});
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), picture(map)); o.receiveShadow = true;
  return o;
}

export function introPlace(ctx) {
  const { K, g, F, theme, still, redraw, picture } = ctx;
  const { m, mesh, slab, box, rbox, cyl } = K, { stone, stoneTop } = theme.teams.red, people = theme.people;
  const wall = m(stone, { top: stoneTop, brick: true }), trim = m(stoneTop), roof = m("#e2583a"), dark = m("#4a3028"), gold = m("#f2c14e"), blue = m("#3f6fc4");
  const add = (geo, mat, x = 0, y = 0, z = 0, to = g) => mesh(geo, mat, to, x, y, z);
  const drum = (r0, r1, h, mat, x, y, z, seg = 24) => add(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y + h / 2, z);
  const arch = (w, h) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, PI, false); return s; };
  const relief = (s, d, mat, x, y, z) => add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 }), mat, x, y, z);

  // ---------- 三層石階與兩側的樓梯 ----------
  add(slab(28, 17.4, 0.5, 1.8), trim, 0, 0, 1.6); add(slab(WIDE[0], 15.6, 0.5, 1.4), trim, 0, 0.5, FRONT[0] - 7.8);
  for (const i of [1, 2]) {
    const y0 = FLOOR[i - 1], h = FLOOR[i] - y0, d = FRONT[i] + 8.6, z = FRONT[i] - d / 2;
    add(slab(WIDE[i], d, h - 0.5, 0.5), wall, 0, y0, z); add(slab(WIDE[i] + 0.6, d + 0.6, 0.5, 0.6), trim, 0, FLOOR[i] - 0.5, z);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
    const h = ((i + 1) / 9) * (FLOOR[1] - FLOOR[0]);
    box(2.1, h, 0.72, i % 2 ? stone : stoneTop, g, s * 12.45, FLOOR[0] + h / 2, 7 - i * 0.7);
  }
  // 硬幣背後的藍色壁龕，中間掛旗
  for (const v of [1, 5, 10, 50]) { relief(arch(5, 4.5), 0.22, trim, SPOT[v][0], FLOOR[0], FRONT[1] - 0.04); relief(arch(4.3, 4.15), 0.1, blue, SPOT[v][0], FLOOR[0], FRONT[1] + 0.16); }
  const standard = (x, y, z, w) => {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -1.7 * w); s.lineTo(0, -2.1 * w); s.lineTo(-w / 2, -1.7 * w); s.closePath();
    relief(s, 0.1, roof, x, y, z); box(w + 0.35, 0.16, 0.2, "#f2c14e", g, x, y, z + 0.08);
    add(new THREE.BoxGeometry(w * 0.36, w * 0.36, 0.1).rotateZ(PI / 4), gold, x, y - 0.9 * w, z + 0.1);
  };
  for (const x of [-6.25, 0, 6.25]) standard(x, 5, FRONT[1] + 0.06, 0.95);

  // ---------- 城堡：後牆、兩座圓塔、後面的尖塔 ----------
  const TOP = 17.1, BACK = -6.7;
  add(slab(17.4, 1.6, TOP - FLOOR[2], 0.2), wall, 0, FLOOR[2], BACK - 0.8); add(slab(17.8, 2.1, 0.4, 0.2), trim, 0, TOP, BACK - 0.8);
  for (let i = -4; i <= 4; i++) add(slab(1.1, 0.8, 0.9, 0.12), wall, i * 1.95, TOP + 0.4, BACK - 0.5);
  const tower = (x, z, y, top, r, spire) => {
    drum(r, r, top - y, wall, x, y, z); drum(r + 0.3, r, 0.5, trim, x, top - 0.5, z); drum(r + 0.3, r + 0.3, 0.5, trim, x, top, z);
    drum(r + 0.22, r + 0.62, 0.5, roof, x, top + 0.5, z); drum(0.07, r + 0.22, spire, roof, x, top + 1, z); add(new THREE.IcosahedronGeometry(0.24, 1), gold, x, top + 1 + spire, z);
  };
  for (const s of [-1, 1]) {
    tower(s * 11.5, -5.8, FLOOR[1], 17.4, 2.1, 5.2);
    for (const y of [13.2, 9.4]) relief(arch(0.7, 1.8), 0.14, dark, s * 11.5, y, -3.78);
    tower(s * 5.2, -8.2, 12, 20.4, 1.5, 4.2);
  }
  tower(0, -8.6, 12, 22.6, 2.3, 5.6);
  relief(arch(0.8, 2), 0.14, dark, 0, 19.2, -6.38);
  const pennant = (x, y, z, c) => {
    drum(0.07, 0.07, 2.2, m("#3b4560"), x, y, z, 8);
    const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(0.7, 0.26, 1.4, -0.2, 2.2, 0.04); s.lineTo(2.1, -1); s.bezierCurveTo(1.2, -1.2, 0.8, -0.8, 0, -1); relief(s, 0.1, c, x + 0.05, y + 2.1, z);
  };
  pennant(0, 29.2, -8.6, m("#4a86c9")); for (const s of [-1, 1]) pennant(s * 11.5, 23.6, -5.8, roof);
  // 兩座圓塔中間拉一串小旗
  const line = new THREE.CatmullRomCurve3([[-9.6, 18.3], [-5, 17.5], [0, 17.2], [5, 17.5], [9.6, 18.3]].map(([x, y]) => new THREE.Vector3(x, y, -3.9)));
  add(new THREE.TubeGeometry(line, 40, 0.05, 5, false), m("#3b4560"));
  for (let i = 0; i < 13; i++) {
    const p = line.getPointAt((i + 0.6) / 13.2), s = new THREE.Shape(); s.moveTo(-0.46, 0); s.lineTo(0.46, 0); s.lineTo(0, -1); s.closePath();
    relief(s, 0.06, [roof, gold, m("#4a86c9"), m("#fff3dc")][i % 4], p.x, p.y, p.z);
  }

  // ---------- 展品 ----------
  const mint = moneyMint(ctx, { both: true }), pieces = new Map(), moving = [];
  for (const { value } of MONEY) {
    const [x, i] = SPOT[value], bill = isBill(value), y = FLOOR[i], z = bill ? FRONT[i] - BILL_BACK : COIN_Z;
    const scale = (MM[value] * (bill ? BILL : COIN)) / SIZE[value].w, w = SIZE[value].w * scale, h = SIZE[value].h * scale;
    // lean 往後仰、pivot 繞直軸翻面；模型的面額那面朝前，先轉過來讓人像那面（正面）朝前
    const lean = new THREE.Group(), pivot = new THREE.Group(), money = mint.take(value); g.add(lean); lean.add(pivot); pivot.add(money); moving.push(lean);
    money.scale.setScalar(scale); money.rotation.y = PI; money.position.z = ((bill ? NOTE_THICK : COIN_THICK) * scale) / 2;
    lean.position.set(x, y + (bill ? BILL_Y : COIN_Y), z); if (bill) lean.rotation.x = -LEAN;
    const tag = plate(`${value} 元`, 3.5, 1.24, picture, redraw); g.add(tag); moving.push(tag);
    if (bill) {
      // 畫架：兩支前腳往上收、一支後腳、一條橫木托著鈔票
      const easel = new THREE.Group(); easel.position.set(x, y, z - 0.14); easel.rotation.x = -LEAN; g.add(easel);
      for (const s of [-1, 1]) { const leg = box(0.3, 6.3, 0.26, "#a8744c", easel, s * 1.62, 3.05, -0.05); leg.rotation.z = s * 0.3; }
      box(3, 0.26, 0.2, "#a8744c", easel, 0, 3.4, -0.18); rbox(w * 0.72, 0.3, 0.72, 0.08, "#c58a5f", easel, 0, BILL_Y - 0.14, 0.3); rbox(1.1, 0.5, 0.42, 0.12, "#b98255", easel, 0, 5.95, 0);
      const back = box(0.26, 5.7, 0.26, "#a8744c", g, x, y + 2.75, z - 1.5); back.rotation.x = 0.13;
      rbox(3.9, 1.6, 0.34, 0.12, "#a8744c", g, x, y + 0.8, FRONT[i] - 0.42); tag.position.set(x, y + 0.8, FRONT[i] - 0.23);
    } else {
      rbox(4.4, 0.34, 2.5, 0.12, "#a8744c", g, x, y + 0.17, z); rbox(4, 1.5, 1.7, 0.16, "#b98255", g, x, y + 1.05, z);
      for (const s of [-1, 1]) rbox(0.5, 0.62, 1.2, 0.12, "#c58a5f", g, x + s * w * 0.31, y + 1.98, z);
      tag.position.set(x, y + 1.05, z + 0.87);
    }
    pieces.set(value, { pivot, w, h, bill, x, y, z, at: 0, from: 0, to: 0, k: 1, lift: 0 });
  }

  // ---------- 廣場：展場的紅繩、路燈、看展的人與羊 ----------
  for (let i = 0; i < 6; i++) {
    const x = -11 + i * 4.4, z = 9.4; drum(0.34, 0.42, 0.16, gold, x, 0.5, z, 16); drum(0.09, 0.09, 1.2, gold, x, 0.6, z, 10); add(new THREE.SphereGeometry(0.2, 14, 10), gold, x, 1.9, z);
    if (i === 5 || i === 2) continue;
    add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 1.65, z), new THREE.Vector3(x + 2.2, 0.75, z + 0.1), new THREE.Vector3(x + 4.4, 1.65, z)), 14, 0.1, 7, false), roof);
  }
  const lamp = (x, z) => { cyl(0.4, 0.52, 0.4, "#3b4560", g, x, 0.2, z, 14); cyl(0.1, 0.14, 4.8, "#3b4560", g, x, 2.7, z, 10); add(new THREE.SphereGeometry(0.58, 18, 12), m("#ffe1a0", { top: "#fff3cf", right: "#ffd27a" }), x, 5.6, z); cyl(0.12, 0.44, 0.26, "#3b4560", g, x, 6.2, z, 14); };
  lamp(-13.2, 11.4); lamp(13.2, 11.4);
  F.person([-6.6, 0, 11.8], UP + 0.25, { coat: people.blue, scarf: people.red, skin: "#e2aa84", cap: people.yellow });
  F.sheep([-9.6, 0, 11.8], UP - 0.5);
  F.person([7.2, 0, 11.8], UP + 0.1, { coat: people.red, scarf: people.cream, skin: "#a66f4c", cap: people.forest });
  F.person([9.1, 0, 11.6], UP + 0.4, { coat: people.orange, scarf: people.forest, skin: "#a66f4c", cap: people.night, size: 0.74, pose: "up" });
  F.person([12.45, 4.55, 3.9], -UP - 0.5, { coat: people.green, scarf: people.yellow, skin: "#6a5138", cap: people.red, pose: "up", size: 0.9 });
  F.sheep([11.6, 0, 11.4], UP + 0.8, { size: 0.9 }); F.sheep([17.4, 0, 6], -UP - 0.3); F.duck([-15.8, -0.85, 9], -UP + 0.4); F.duck([-15.2, -0.85, 12], -UP - 0.2, 0.72);

  // ---------- 鏡頭與按鈕 ----------
  // 全景的鏡頭不晃，疊在錢上的按鈕才按得準；sway 給一個趨近 0 的數，人和羊照樣會動
  const shots = { all: { f: [0, 7.9, 0], w: 31, h: 21.8, el: 12, az: 0, sway: Number.MIN_VALUE, tall: { w: 28.6, h: 30, el: 15 } } }, spots = [];
  // 硬幣從外側往城堡看，看得到厚度；鈔票翻面時會往前伸，鏡頭正一點才不會伸出畫面
  for (const [value, p] of pieces) {
    const low = p.bill ? BILL_Y : COIN_Y, top = p.y + low + p.h;
    shots[value] = { f: [p.x, (p.y + top) / 2 + 0.1, p.z], w: Math.max(p.w, 4.4) + (p.bill ? 1.2 : 2), h: top - p.y + 1, el: p.bill ? 9 : 6, az: Math.sign(Math.round(p.x)) * (p.bill ? 4 : 9) };
    const half = Math.max(p.w, 3.9) / 2;
    spots.push({ key: String(value), box: new THREE.Box3(new THREE.Vector3(p.x - half, p.y + 0.1, p.z), new THREE.Vector3(p.x + half, top, p.z + 0.2)) });
  }

  const pose = (p) => {
    // 轉半圈要掃過半個寬：鈔票往前離開畫架、硬幣往上離開木座，轉完再放回去
    const out = Math.abs(Math.sin(p.at));
    p.pivot.rotation.y = p.at;
    p.pivot.position.set(0, p.h / 2 + p.lift * 0.42 + out * (p.bill ? 0.3 : 0.9), (p.bill ? out * (p.w / 2 + 0.3) + p.lift * 0.5 : 0) + 0.06);
  };
  for (const p of pieces.values()) pose(p);

  let state = { value: null, back: false, hover: null };
  return {
    moving, shots,
    /** 打開說明卡時收掉全部的按鈕，才不會有看不見的按鈕留在卡片底下 */
    spots: () => (state.value === null ? spots : []),
    /** state：value 正在看的面額（null 是全景）、back 翻到背面、hover 指到或按 Tab 停在哪一枚 */
    set(next) {
      state = next;
      for (const [value, p] of pieces) {
        const to = value === state.value && state.back ? PI : 0;
        if (to !== p.to) { p.from = p.at; p.to = to; p.k = 0; }
        if (still) { p.at = p.to; p.k = 1; pose(p); }
      }
    },
    tick(_, dt) {
      let busy = false;
      for (const [value, p] of pieces) {
        const up = !still && state.value === null && state.hover === value ? 1 : 0;
        if (p.k >= 1 && Math.abs(up - p.lift) < 0.002) continue;
        p.k = Math.min(1, p.k + dt / FLIP); p.at = p.from + (p.to - p.from) * smooth(p.k);
        p.lift += (up - p.lift) * (1 - Math.exp(-dt * 14));
        pose(p); busy = true;
      }
      return busy;
    },
    dispose: () => mint.dispose(),
  };
}
