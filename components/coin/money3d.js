// 錢的模型：付款、購物、找零、認識新臺幣、等值換算、數錢共用。
// 硬幣是有厚度的圓柱、鈔票是微微翹起的紙，貼 public/images/coins 的照片；遊戲用面額那一面（_back），會翻面的才載入人像那面。
import * as THREE from "three";
import { CANVAS_FAMILY, paintText } from "@/lib/canvas-font";
import { BRAND } from "@/lib/design-tokens";
import { newCanvas } from "@/lib/gl/canvas";
import { made } from "@/lib/gl/made";
import { COIN_THICK, FACE_INSET, FACE_LIFT, MONEY, NOTE_CURL, NOTE_PARTS, NOTE_THICK } from "./money-size";

export { COIN_THICK, MONEY, NOTE_THICK };

const isNote = (value) => value >= 100;

/**
 * 把錢排進 w × h 的平面：從 max 開始往下縮到放得進，再把每一行排得差不多長，不會剩一枚落單。
 * corner 是那塊平面的圓角半徑，靠近上下緣的行會讓開。回傳順序跟 values 一樣，x、y 以中心為原點、y 朝上，s 是縮放，w、h 是縮放後的大小。
 * 給了 least（硬幣至少要多寬），硬幣和鈔票混著放、擠到硬幣太小時就先縮鈔票，鈔票大張，縮了還認得出來。
 * @param {number[]} values
 * @param {{ max?: number, gap?: number, corner?: number, least?: number }} [options]
 */
export function packMoney(values, w, h, { max = 0.46, gap = 0.4, corner = 0, least = 0 } = {}) {
  if (!values.length) return [];
  const coins = values.filter((v) => !isNote(v)), narrow = Math.min(...coins.map((v) => MONEY[v].w));
  let laid = pack(values, w, h, { max, gap, corner }, 1);
  if (!least || !coins.length || coins.length === values.length) return laid.out;
  for (let k = 0.95; laid.s * narrow < least && k > 0.4; k *= 0.95) { const next = pack(values, w, h, { max, gap, corner }, k); if (next.s > laid.s) laid = next; }
  return laid.out;
}

/** 排一次；note 是鈔票比硬幣多縮多少 */
function pack(values, w, h, { max, gap, corner }, note) {
  const own = (value) => (isNote(value) ? note : 1);
  /** 照每行最寬 limit 去排 */
  const wrap = (s, limit) => {
    const rows = [];
    values.forEach((value, i) => {
      const cw = MONEY[value].w * s * own(value), ch = MONEY[value].h * s * own(value), last = rows.at(-1);
      const row = last && last.w + gap * s + cw <= limit ? last : { w: -gap * s, h: 0, items: [] };
      if (row !== last) rows.push(row);
      row.items.push({ i, cw, ch, x: row.w + gap * s + cw / 2 });
      row.w += gap * s + cw; row.h = Math.max(row.h, ch);
    });
    let y = (rows.reduce((sum, r) => sum + r.h, 0) + (rows.length - 1) * gap * s) / 2;
    const tall = y * 2;
    for (const r of rows) { r.y = y - r.h / 2; y -= r.h + gap * s; }
    return { rows, tall };
  };
  /** 圓角讓上下緣的行變窄 */
  const room = (r) => { const over = Math.max(0, Math.abs(r.y) + r.h / 2 - (h / 2 - corner)); return w - 2 * (corner - Math.sqrt(Math.max(0, corner ** 2 - over ** 2))); };
  const fits = ({ rows, tall }) => tall <= h && rows.every((r) => r.w <= room(r));
  let s = max, laid = wrap(s, w);
  while (!fits(laid) && s > 0.02) {
    // 同樣大小下，先試窄一點的行寬，圓角的盤子常常這樣就放得進
    const tighter = [0.9, 0.8, 0.7].map((k) => wrap(s, w * k)).find(fits);
    if (tighter) { laid = tighter; break; }
    s *= 0.96; laid = wrap(s, w);
  }
  // 行數不變的前提下把行寬收到最窄，每行就差不多長
  for (let k = 0.96, n = laid.rows.length; k > 0.3; k -= 0.04) { const next = wrap(s, w * k); if (next.rows.length > n || !fits(next)) break; laid = next; }
  const out = [];
  for (const r of laid.rows) for (const c of r.items) out[c.i] = { x: c.x - r.w / 2, y: r.y, s: s * own(values[c.i]), w: c.cw, h: c.ch };
  return { s, out };
}

/**
 * 造錢：每種面額的幾何、材質與照片只做一份，take 拿到的都是副本。
 * 平躺在 xy 平面、面額朝 +z、底貼著 z=0、中心在原點；要擺在地上就放進 rotation.x = −90° 的群組。
 * 拿到的東西一定要放在 place 的 moving 群組底下，引擎合併靜態網格時會丟掉照片的 uv。
 * 用 P（不換季節色）造：錢不跟著季節變色。離開時呼叫 dispose。
 * @param {{ P: any, picture: (map: THREE.Texture) => THREE.Material, redraw: () => void }} ctx
 * @param {{ both?: boolean }} [options] both：背面也貼照片（會翻面給人看的才需要，圖多載一倍）
 */
export function moneyMint({ P, picture, redraw }, { both = false } = {}) {
  const struck = new Map(), trash = [], loader = new THREE.TextureLoader();
  let gone = false;
  /** 照片抓不到（或還在路上）時頂著：這種錢的底色加面額數字，不會是一塊空白 */
  const plain = (value) => {
    const { w, h, edge } = MONEY[value], canvas = newCanvas(Math.round((128 * w) / h), 128), map = new THREE.CanvasTexture(canvas);
    paintText(String(value), () => {
      if (gone) return;
      const c = canvas.getContext("2d"); c.fillStyle = edge; c.fillRect(0, 0, canvas.width, 128);
      c.fillStyle = BRAND.ink; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `900 ${value === 10 || value === 50 ? 64 : 76}px ${CANVAS_FAMILY}`; c.fillText(String(value), canvas.width / 2, 68);
      map.needsUpdate = true;
    });
    return map;
  };
  const photo = (name, value) => {
    const stand = plain(value), mat = picture(stand, MONEY[value].edge);
    const map = loader.load(`/images/coins/${name}.webp`, () => { if (gone) return; map.colorSpace = THREE.SRGBColorSpace; mat.uniforms.uMap.value = map; redraw(); });
    map.anisotropy = 8; trash.push(stand, map, mat);
    return mat;
  };
  /** 紙的兩端微微翹起 */
  const curl = (geo, w) => made("curl", [geo, w], () => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + NOTE_CURL * (Math.abs(p.getX(i)) / (w / 2)) ** 3); geo.computeVertexNormals(); return geo; });
  const strike = (value) => {
    const { w, h, edge } = MONEY[value], g = new THREE.Group(), note = isNote(value), t = note ? NOTE_THICK : COIN_THICK;
    const body = note ? curl(new THREE.BoxGeometry(w, h, t, NOTE_PARTS, 1, 1).translate(0, 0, t / 2), w) : new THREE.CylinderGeometry(h / 2, h / 2, t, 48).rotateX(Math.PI / 2).translate(0, 0, t / 2);
    const side = P.mesh(body, P.m(edge), g); side.receiveShadow = false;
    const face = note ? curl(new THREE.PlaneGeometry(w, h, NOTE_PARTS, 1), w) : new THREE.CircleGeometry(h / 2 - FACE_INSET, 48);
    trash.push(body, face);
    for (const [name, z, turn] of [[`${value}_back`, t + FACE_LIFT, 0], ...(both ? [[`${value}`, -FACE_LIFT, Math.PI]] : [])]) {
      const o = new THREE.Mesh(turn && note ? face.clone().scale(1, 1, -1) : face, photo(name, value));
      if (turn && note) trash.push(o.geometry);
      o.position.z = z; o.rotation.y = turn; o.receiveShadow = true; g.add(o);
    }
    return g;
  };
  const make = (value) => { if (!struck.has(value)) struck.set(value, strike(value)); return struck.get(value); };
  return {
    /** 先把這幾種面額的照片抓下來，第一次 take 就有圖案。場景建好就呼叫，重複呼叫沒關係 @param {number[]} values */
    preload(values) { values.forEach(make); },
    /** @param {number} value @returns {THREE.Group} */
    take(value) { return make(value).clone(); },
    dispose() { gone = true; for (const t of trash) t.dispose(); },
  };
}
