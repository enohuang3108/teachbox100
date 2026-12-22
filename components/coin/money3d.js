// 錢的模型：付款、購物、找零、認識新臺幣、等值換算、數錢共用。
// 硬幣是有厚度的圓柱、鈔票是微微翹起的紙，貼 public/images/coins 的照片；遊戲用面額那一面（_back），會翻面的才載入人像那面。
import * as THREE from "three";
import { CANVAS_FAMILY } from "@/lib/canvas-font";
import { BRAND } from "@/lib/design-tokens";

/**
 * 面額 → 高、寬、邊的顏色。單位跟 DOM 版的 Money 一樣是「字級」：硬幣之間照真的大小比例，
 * 鈔票照自己真的長寬比，但高度縮到跟 50 元差不多——照同一把尺，1 元看得清楚時百元鈔會有半個螢幕寬。
 * @type {Record<number, { h: number, w: number, edge: string }>}
 */
export const MONEY = {
  1: { h: 2.6, w: 2.6, edge: "#b57a5c" }, 5: { h: 2.85, w: 2.85, edge: "#9a9a96" }, 10: { h: 3.2, w: 3.2, edge: "#a9adb1" }, 50: { h: 3.45, w: 3.45, edge: "#b79a4c" },
  100: { h: 3.1, w: 6.4, edge: "#e3b7b4" }, 200: { h: 3.1, w: 6.64, edge: "#bcd0bd" }, 500: { h: 3.1, w: 6.94, edge: "#d9b9b0" }, 1000: { h: 3.1, w: 7.13, edge: "#b4c3d8" }, 2000: { h: 3.1, w: 7.38, edge: "#cdb5da" },
};
const isNote = (value) => value >= 100;
/** 硬幣與鈔票的厚度（字級） */
export const COIN_THICK = 0.275, NOTE_THICK = 0.06;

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
  const made = new Map(), trash = [], loader = new THREE.TextureLoader();
  let gone = false;
  /** 照片抓不到（或還在路上）時頂著：這種錢的底色加面額數字，不會是一塊空白 */
  const plain = (value) => {
    const { w, h, edge } = MONEY[value], canvas = document.createElement("canvas"); canvas.height = 128; canvas.width = Math.round((128 * w) / h);
    const c = canvas.getContext("2d"); c.fillStyle = edge; c.fillRect(0, 0, canvas.width, 128);
    c.fillStyle = BRAND.ink; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `900 ${value === 10 || value === 50 ? 64 : 76}px ${CANVAS_FAMILY}`; c.fillText(String(value), canvas.width / 2, 68);
    return new THREE.CanvasTexture(canvas);
  };
  const photo = (name, value) => {
    const stand = plain(value), mat = picture(stand);
    const map = loader.load(`/images/coins/${name}.webp`, () => { if (gone) return; map.colorSpace = THREE.SRGBColorSpace; mat.uniforms.uMap.value = map; redraw(); });
    map.anisotropy = 8; trash.push(stand, map, mat);
    return mat;
  };
  /** 紙的兩端微微翹起 */
  const curl = (geo, w) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + 0.2 * (Math.abs(p.getX(i)) / (w / 2)) ** 3); geo.computeVertexNormals(); return geo; };
  const strike = (value) => {
    const { w, h, edge } = MONEY[value], g = new THREE.Group(), note = isNote(value), t = note ? NOTE_THICK : COIN_THICK;
    const body = note ? curl(new THREE.BoxGeometry(w, h, t, 12, 1, 1).translate(0, 0, t / 2), w) : new THREE.CylinderGeometry(h / 2, h / 2, t, 48).rotateX(Math.PI / 2).translate(0, 0, t / 2);
    const side = P.mesh(body, P.m(edge), g); side.receiveShadow = false;
    const face = note ? curl(new THREE.PlaneGeometry(w, h, 12, 1), w) : new THREE.CircleGeometry(h / 2 - 0.03, 48);
    trash.push(body, face);
    for (const [name, z, turn] of [[`${value}_back`, t + 0.012, 0], ...(both ? [[`${value}`, -0.012, Math.PI]] : [])]) {
      const o = new THREE.Mesh(turn && note ? face.clone().scale(1, 1, -1) : face, photo(name, value));
      if (turn && note) trash.push(o.geometry);
      o.position.z = z; o.rotation.y = turn; o.receiveShadow = true; g.add(o);
    }
    return g;
  };
  const make = (value) => { if (!made.has(value)) made.set(value, strike(value)); return made.get(value); };
  return {
    /** 先把這幾種面額的照片抓下來，第一次 take 就有圖案。場景建好就呼叫，重複呼叫沒關係 @param {number[]} values */
    preload(values) { values.forEach(make); },
    /** @param {number} value @returns {THREE.Group} */
    take(value) { return make(value).clone(); },
    dispose() { gone = true; for (const t of trash) t.dispose(); },
  };
}
