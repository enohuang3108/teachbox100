// 櫃台上的東西：價格牌、小價卡、放錢的斜盤、購物籃。錢在 components/coin/money3d.js。
import * as THREE from "three";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";
import { BRAND } from "@/lib/design-tokens";

const WOOD = "#b98255", TIMBER = "#a8744c", RED = "#e2583a", CREAM = "#fff3dc", GOLD = "#f2c14e";

/** 正面朝 +z 的一塊字。write 同樣的字不重畫；字型到了再畫一次，並用 ready 要求重畫畫面 */
export function label(w, h, paint, ready, px = 128) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(1024, Math.round(w * px)); canvas.height = Math.round((canvas.width * h) / w);
  const c = canvas.getContext("2d"), map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  let now = null, gone = false;
  const draw = () => { c.clearRect(0, 0, canvas.width, canvas.height); paint(c, canvas.width, canvas.height, now); map.needsUpdate = true; };
  return {
    mesh,
    write(value) {
      const text = String(value);
      if (text === now) return;
      now = text; draw();
      loadCanvasFont("900 60px", `${text}總金額元`).then(() => { if (!gone && now === text) { draw(); ready(); } }).catch(() => {});
    },
    dispose() { gone = true; map.dispose(); mesh.material.dispose(); mesh.geometry.dispose(); },
  };
}

/** 一行字置中，每段有自己的相對大小；太寬就整行縮小 */
function line(c, parts, cx, base, size, max) {
  const font = (k) => `900 ${k}px ${CANVAS_FAMILY}`;
  const wide = (s) => parts.reduce((sum, [text, k], i) => { c.font = font(s * k); return sum + c.measureText(text).width + (i ? s * 0.12 : 0); }, 0);
  const s = size * Math.min(1, max / wide(size));
  let x = cx - wide(s) / 2;
  c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = BRAND.ink;
  for (const [text, k] of parts) { c.font = font(s * k); c.fillText(text, x, base); x += c.measureText(text).width + s * 0.12; }
}
const paintPrice = (c, W, H, n) => line(c, [[n, 1], ["元", 0.55]], W / 2, H * 0.8, H * 0.86, W * 0.92);
const paintTotal = (c, W, H, n) => line(c, [["總金額", 0.6], [n, 1], ["元", 0.6]], W / 2, H * 0.8, H * 0.86, W * 0.94);
const paintHint = (c, W, H, text) => {
  const rows = text.split("\n"), size = H / (rows.length * 1.3);
  c.fillStyle = "#4d5a48"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `900 ${size}px ${CANVAS_FAMILY}`;
  rows.forEach((row, i) => c.fillText(row, W / 2, (H / rows.length) * (i + 0.5), W));
};

/** 付款的大價格牌：站在櫃台上的木框立牌，微微往後仰 */
export const SIGN = { w: 5.2, h: 3 };
export function priceSign(K, ready) {
  const g = new THREE.Group(), { w, h } = SIGN, face = new THREE.Group();
  face.position.set(0, 0.42, 0); face.rotation.x = -0.12; g.add(face);
  K.rbox(w, h, 0.34, 0.16, WOOD, face, 0, h / 2, 0); K.rbox(w - 0.5, h - 0.5, 0.12, 0.05, CREAM, face, 0, h / 2, 0.16);
  for (const s of [-1, 1]) { K.box(0.4, 0.5, 1.5, TIMBER, g, s * w * 0.32, 0.25, -0.1); K.cyl(0.13, 0.13, 0.14, GOLD, face, s * (w / 2 - 0.25), h - 0.25, 0.2, 10).rotation.x = Math.PI / 2; }
  K.bake(g, []);
  const text = label(w - 0.7, h - 0.8, paintPrice, ready); text.mesh.position.set(0, h / 2, 0.24); face.add(text.mesh);
  return { g, write: text.write, dispose: text.dispose };
}

/** 貨架邊上的小價卡，兩條麻繩吊著 */
export const CARD = { w: 2.75, h: 1.2 };
export function priceCard(K, ready) {
  const g = new THREE.Group(), { w, h } = CARD;
  K.rbox(w, h, 0.14, 0.06, CREAM, g, 0, 0, 0.07); K.rbox(w, 0.16, 0.18, 0.05, RED, g, 0, h / 2 - 0.02, 0.09);
  K.bake(g, []);
  const text = label(w - 0.2, h - 0.2, paintPrice, ready, 160); text.mesh.position.set(0, -0.06, 0.16); g.add(text.mesh);
  return { g, write: text.write, dispose: text.dispose };
}

/** 放錢的斜盤：原點在前緣中央，往後仰，坐在教室後面也看得到每一枚。face 的 y 沿著斜面往上 */
export function moneyTray(K, ready, { w, long, lean }) {
  const g = new THREE.Group(), face = new THREE.Group(), depth = long * Math.cos(lean), rise = long * Math.sin(lean);
  const side = new THREE.Shape(); side.moveTo(0, 0); side.lineTo(-depth, 0); side.lineTo(-depth, rise + 0.3); side.lineTo(0, 0.3); side.closePath();
  const wedge = new THREE.ExtrudeGeometry(side, { depth: w - 0.3, bevelEnabled: false }).rotateY(-Math.PI / 2).translate((w - 0.3) / 2, 0, 0);
  K.mesh(wedge, K.m(TIMBER), g);
  face.position.y = 0.3; face.rotation.x = lean - Math.PI / 2; g.add(face);
  K.box(w - 0.4, long - 0.4, 0.12, "#a9b8a2", face, 0, long / 2, 0.02);
  for (const s of [-1, 1]) { K.rbox(0.34, long, 0.46, 0.1, WOOD, face, s * (w / 2 - 0.17), long / 2, 0.12); K.rbox(w, 0.34, 0.46, 0.1, WOOD, face, 0, long / 2 + s * (long / 2 - 0.17), 0.12); }
  K.bake(g, []);
  const top = new THREE.Group(); top.position.set(0, long / 2, 0.09); face.add(top);
  const hint = label(w * 0.62, long * 0.42, paintHint, ready, 90); hint.write("點錢包裡的錢\n放到這裡"); top.add(hint.mesh);
  return { g, top, area: [w - 0.95, long - 0.95], size: [w, rise + 0.6, depth], empty(on) { hint.mesh.visible = on; }, dispose: hint.dispose };
}

/** 購物籃：紅色塑膠籃，四面往外斜、側面有長孔，提把倒向後面；前面掛總金額 */
export const BASKET = { w: 7.6, d: 3.4, h: 1.35 };
export function basket(K, ready) {
  const g = new THREE.Group(), { w, d, h } = BASKET, tilt = 0.13;
  K.rbox(w - 0.5, 0.2, d - 0.5, 0.08, "#c9482f", g, 0, 0.1, 0);
  const wall = (len, x, z, turn) => {
    const side = new THREE.Group(), s = new THREE.Shape(); side.position.set(x, 0.05, z); side.rotation.y = turn; g.add(side);
    const a = len / 2 - 0.2, b = len / 2 + 0.02;
    s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(b, h); s.lineTo(-b, h); s.closePath();
    const n = Math.round(len / 0.62), step = (len - 0.9) / n;
    for (let i = 0; i < n; i++) for (const y of [0.3, 0.78]) {
      const cx = (i - (n - 1) / 2) * step, r = 0.09, p = new THREE.Path();
      p.moveTo(cx - r, y); p.lineTo(cx - r, y + 0.26); p.absarc(cx, y + 0.26, r, Math.PI, 0, true); p.lineTo(cx + r, y); p.absarc(cx, y, r, 0, Math.PI, true); s.holes.push(p);
    }
    const panel = K.mesh(new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: false, curveSegments: 4 }), K.m(RED), side); panel.rotation.x = tilt;
    K.rbox(len + 0.2, 0.26, 0.34, 0.1, RED, side, 0, h, h * Math.sin(tilt) + 0.06);
  };
  wall(w - 0.3, 0, d / 2 - 0.2, 0); wall(w - 0.3, 0, -(d / 2 - 0.2), Math.PI); wall(d - 0.3, w / 2 - 0.2, 0, Math.PI / 2); wall(d - 0.3, -(w / 2 - 0.2), 0, -Math.PI / 2);
  // 提把：一根彎管倒在後緣
  const bend = new THREE.CatmullRomCurve3([[-w / 2 - 0.1, h, 0], [-w / 2 + 0.1, h + 0.2, -1.3], [-w / 2 + 1.1, h + 0.3, -d / 2 - 0.45], [w / 2 - 1.1, h + 0.3, -d / 2 - 0.45], [w / 2 - 0.1, h + 0.2, -1.3], [w / 2 + 0.1, h, 0]].map((p) => new THREE.Vector3(...p)));
  K.mesh(new THREE.TubeGeometry(bend, 40, 0.13, 8), K.m("#3b4560"), g);
  const plate = new THREE.Group(); plate.position.set(0, h * 0.52, d / 2 + 0.14); plate.rotation.x = tilt - 0.2; g.add(plate);
  K.rbox(4.9, 1.12, 0.16, 0.07, CREAM, plate, 0, 0, 0);
  K.bake(g, []);
  const text = label(4.6, 0.92, paintTotal, ready, 200); text.mesh.position.z = 0.1; plate.add(text.mesh);
  return { g, write: text.write, dispose: text.dispose };
}

/** 籃子裡第 i 個（共 n 個）放哪、縮多小。後排墊高，才看得到 */
export function basketSpot(i, n) {
  const lines = n <= 4 ? 1 : 2, front = Math.ceil(n / lines), back = lines === 2 && i >= front, count = back ? n - front : lines === 2 ? front : n;
  const col = back ? i - front : i, s = lines === 1 ? 0.76 : front <= 5 ? 0.58 : 0.5, pitch = Math.min(1.9, (BASKET.w - 0.9) / count);
  return { x: (col - (count - 1) / 2) * pitch, y: back ? 1.6 : lines === 2 ? 0.8 : 0.6, z: lines === 1 ? -0.1 : back ? -0.75 : 0.62, s };
}
