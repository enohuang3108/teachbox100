// 教學單元的場景檔：在 node 裡用真的 three.js 把場景跑一遍（不用開瀏覽器），場上出現過的形狀都打包起來，附上指紋。
// worker 裡同一份場景程式再跑一次（lib/gl/three-lite），照指紋找到這裡做好的形狀。
// 六套配色 × 橫直 × 每個狀態都走過；最後用替身也跑一遍，逐件比對位置、材質、投影，不一樣就停下來。
//   node scripts/launcher/export-practice.mjs <單元>    單元與狀態在 scripts/launcher/practice/units.js
// 改了場景（components/practice/scene.js、place.js、首頁的樹石人羊…）就重跑，再重跑 build-worker.mjs。
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { esbuild } from "./esbuild.mjs";
import { packShapes } from "./practice/pack-shapes.mjs";
import animalPacks from "../../components/home/islands/animals/generated/packs.json" with { type: "json" };
import { litePlugin, realPlugin } from "./practice/alias.mjs";

const THEMES = ["winter", "spring", "summer", "autumn", "canyon", "night"], VIEW = { wide: [1280, 800, { top: 96, right: 570, bottom: 144, left: 16 }], tall: [720, 1280, { top: 0, right: 0, bottom: 0, left: 0 }] };

// 場景只在畫字時用到畫布：假的就好，形狀與位置不靠它（木牌的字寬兩邊用同一個假的量法）。順便記下寫了哪些字
const written = new Set();
const paper = new Proxy({}, { get: (_, k) => (k === "fillText" ? (s) => { for (const c of s) written.add(c); } : k === "measureText" ? (s) => ({ width: s.length * 40, actualBoundingBoxAscent: 30, actualBoundingBoxDescent: 8 }) : /^create/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
globalThis.OffscreenCanvas = class { constructor(width, height) { this.width = width; this.height = height; } getContext() { return paper; } };

const dir = mkdtempSync(join(tmpdir(), "practice-"));
async function load(name, plugin, contents) {
  const outfile = join(dir, `${name}.mjs`);
  await esbuild.build({ stdin: { contents, resolveDir: process.cwd(), loader: "js" }, bundle: true, format: "esm", platform: "neutral", mainFields: ["module", "main"], target: "es2022", outfile, tsconfig: "tsconfig.json", logLevel: "error", loader: { ".js": "jsx" }, plugins: [plugin] });
  return import(outfile);
}
const ENTRY = `export { createScene } from "./components/practice/scene.js"; export { UNITS } from "./scripts/launcher/practice/units.js"; export { printOf } from "./lib/gl/three-lite/hash"; export { SCENE_TEXT, fontsReady } from "./components/practice-lite/canvas-font";`;

const arr = (m) => Array.from(m.elements);
/** 跑完一個狀態的場景：每個網格的指紋、位置、材質 */
function snapshot(world, printOf) {
  const out = [];
  world.scene.updateMatrixWorld(true);
  const visit = (o, shown) => {
    shown &&= o.visible;
    // 合併之後留下的空殼不算
    if (o.isMesh && (o.geometry.isLite ? o.geometry.a || o.geometry.b : o.geometry.attributes.position)) out.push({ o, shown, h: o.geometry.a === undefined ? null : printOf(o.geometry), at: arr(o.matrixWorld), cast: o.castShadow, receive: o.receiveShadow, order: o.renderOrder, ...(o.isInstancedMesh ? { count: o.count, inst: Array.from(o.instanceMatrix.array), colors: o.instanceColor ? Array.from(o.instanceColor.array) : null } : {}) });
    for (const c of o.children) visit(c, shown);
  };
  visit(world.scene, true);
  return out;
}
function* walk({ createScene, UNITS }, name) {
  const { place, tour } = UNITS[name];
  for (const theme of THEMES) for (const form of ["wide", "tall"]) {
    const world = createScene({ place, theme, still: true }), [w, h, insets] = VIEW[form];
    let i = 0;
    for (const shot of ["setup", "play"]) {
      world.show(shot);
      for (const state of tour(form === "tall")) { world.set(state); world.resize(w, h, insets); world.step(1000 + i * 16, 0.016); yield { key: `${theme}/${form}/${shot}/${i++}`, world }; }
    }
  }
}

export async function exportPractice(name) {
  const real = await load("real", realPlugin, `${ENTRY} export { buildProduct } from "@/components/shop/products"; export { kit } from "@/components/home/islands/models"; export { createToon } from "@/components/cannon/toon";`);
  const lite = await load("lite", litePlugin, `${ENTRY} export { stock } from "./components/practice-lite/products";`);
  if (!real.UNITS[name]) throw new Error(`scripts/launcher/practice/units.js 沒有 ${name}`);

  real.fontsReady(); lite.fontsReady(); // 字馬上畫，才知道寫了哪些
  // ---------- 走一遍，收形狀 ----------
  const shapes = new Map(), expected = new Map();
  let first = null, hasAnimals = false;
  const add = (h, g, { uv, uneven, double }) => {
    let s = shapes.get(h);
    const p = g.attributes.position;
    if (!s) shapes.set(h, (s = { h, g, uv: false, smooth: false, score: 0 }));
    else if (s.g !== g && (s.g.attributes.position.count !== p.count || p.array.some((v, i) => Math.abs(v - s.g.attributes.position.array[i]) > 1e-3))) throw new Error(`同一個指紋有兩種形狀（${p.count} 個頂點）：hash.ts 沒把會影響形狀的參數算進去`);
    s.uv ||= uv; s.smooth ||= uneven || double;
  };
  const products = {}, unit = real.UNITS[name];
  const groups = new Map(unit.packs?.map((key) => [key, new Set()]));
  for (const { key, world } of walk(real, name)) {
    const list = snapshot(world, real.printOf);
    for (const m of list) {
      const g = m.o.geometry, mat = m.o.material;
      if (m.h === null) throw new Error(`${key}：有形狀沒有指紋（${g.type}，${g.attributes.position.count} 個頂點）`);
      // 同場有舊入口的羊或鴨時會共用既有批次，仍然需要 F.animal。
      if (m.o.prepare || m.o.packs) hasAnimals = true;
      if (m.o.packs) {
        for (const pack of m.o.packs) {
          if (!groups.has(pack)) groups.set(pack, new Set());
          groups.get(pack).add(m.h);
        }
        continue;
      }
      const scale = [0, 4, 8].map((i) => Math.hypot(...m.at.slice(i, i + 3)));
      add(m.h, g, { uv: !!(mat.map || mat.uniforms?.uMap), uneven: m.count !== undefined || Math.max(...scale) > Math.min(...scale) * 1.001, double: mat.side === 2 });
    }
    expected.set(key, list.map(({ o, ...m }) => ({ ...m, packs: o.packs })));
    if (!first) first = { list, cam: world.cam };
  }
  if (unit.products) Object.assign(products, stockOf(real, unit.products, add));

  const unknown = [...written].filter((c) => !real.SCENE_TEXT.includes(c)).join("");
  if (unknown) throw new Error(`3D 裡的字「${unknown}」不在小字型裡：加進 components/practice-lite/canvas-font.ts 的 SCENE_TEXT，跑 uv run scripts/practice-font.py`);

  // ---------- 替身跑一遍，要一樣 ----------
  lite.stock(products);
  const shown = new Set();
  let compared = 0;
  for (const { key, world } of walk(lite, name)) {
    const mine = snapshot(world, lite.printOf), want = expected.get(key);
    if (mine.length !== want.length) throw new Error(`${key}：three.js 有 ${want.length} 個網格，替身有 ${mine.length} 個`);
    mine.forEach((m, i) => {
      const w = want[i], where = `${key} 第 ${i} 個網格`;
      if (m.shown) shown.add(m.h);
      if (m.o.packs?.join() !== w.packs?.join()) throw new Error(`${where}：分檔清單不一致`);
      if (m.h !== w.h) throw new Error(`${where}：形狀的指紋不一樣`);
      for (const k of ["shown", "cast", "receive", "order", "count"]) if (m[k] !== w[k]) throw new Error(`${where}：${k} 是 ${m[k]}，three.js 是 ${w[k]}`);
      for (const k of ["at", "inst", "colors"]) if (m[k] && m[k].some((v, j) => Math.abs(v - w[k][j]) > 2e-4 * Math.max(1, Math.abs(v)))) throw new Error(`${where}：${k} 跟 three.js 差太多`);
      compared++;
    });
  }

  // ---------- 開場看起來越大、檔案越小的越早送 ----------
  const vp = arr(first.cam.projectionMatrix.clone().multiply(first.cam.matrixWorldInverse)), clampN = (v) => Math.max(-1.05, Math.min(1.05, v));
  const area = (g, m) => {
    const p = g.attributes.position, I = g.index, n = I ? I.count : p.count, P = new Float64Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)], [x, y, z] = [0, 1, 2].map((k) => m[k] * a + m[4 + k] * b + m[8 + k] * c + m[12 + k]), w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
      P[i * 3] = clampN((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w); P[i * 3 + 1] = clampN((vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w); P[i * 3 + 2] = w;
    }
    let sum = 0;
    for (let k = 0; k < n; k += 3) { const [a, b, c] = [k, k + 1, k + 2].map((j) => (I ? I.getX(j) : j) * 3); if (P[a + 2] <= 0 || P[b + 2] <= 0 || P[c + 2] <= 0) continue; const s = (P[b] - P[a]) * (P[c + 1] - P[a + 1]) - (P[b + 1] - P[a + 1]) * (P[c] - P[a]); if (s > 0) sum += s / 2; }
    return sum;
  };
  const times = (a, b) => { const out = []; for (let c = 0; c < 16; c += 4) for (let r = 0; r < 4; r++) out[c + r] = a[r] * b[c] + a[4 + r] * b[c + 1] + a[8 + r] * b[c + 2] + a[12 + r] * b[c + 3]; return out; };
  for (const m of first.list) {
    const s = m.shown && shapes.get(m.h);
    if (!s) continue;
    // 開場就看得到的至少加一點，排在之後才會出現的前面
    s.score += 1e-6;
    for (let i = 0; i < (m.count ?? 1); i++) s.score += area(s.g, m.count === undefined ? m.at : times(m.at, m.inst.slice(i * 16, i * 16 + 16)));
  }

  // ---------- 打包 ----------
  for (const [key, prints] of groups) {
    if (!prints.size || [...prints].some((h) => !shown.has(h))) throw new Error(`${key}：替身巡覽漏了形狀`);
    if ([...prints].some((h) => !animalPacks[key]?.prints.includes(h))) throw new Error(`${key}：共用分檔漏了形狀，請重跑 export-animals.mjs`);
  }
  // 三角形數當檔案大小看，留一點底才不會讓碎片全部搶到前面。
  const worth = (s) => s.score / ((s.g.index ?? s.g.attributes.position).count / 3 + 300);
  const { packed, raw, json, items, tris } = packShapes([...shapes.values()].sort((a,b) => worth(b) - worth(a)), {
    ...(unit.products ? { products } : {}),
  });
  mkdirSync("public/launcher", { recursive: true });
  writeFileSync(`public/launcher/${name}.bin`, packed);
  const hash = createHash("md5").update(packed).digest("hex").slice(0, 8);
  mkdirSync(`components/${name}-lite/generated`, { recursive: true });
  writeFileSync(`components/${name}-lite/generated/scene.ts`, `// scripts/launcher/export-practice.mjs 產生，不要手改\nexport const SCENE = "/launcher/${name}.bin?v=${hash}";\n/** 解開後的大小：worker 先開好這麼大的空間，邊收邊填 */\nexport const SCENE_SIZE = ${raw};\n${hasAnimals ? "export const HAS_ANIMALS = true;\n" : ""}`);
  const opening = [...shapes.values()].filter((s) => s.score > 0).length;
  console.log(`${name}.bin 傳輸 ${Math.round(packed.length / 1024)} KB（解開 ${Math.round(raw / 1024)} KB、檔頭 ${Math.round(json / 1024)} KB）：${items.length} 種形狀（開場 ${opening}）、${Math.round(tris)} 三角形；替身跟 three.js 比對 ${compared} 個網格一致`);
}

/** 每個商品做一次，記下零件：形狀放進場景檔，位置與材質放檔頭（components/practice-lite/products.ts 照著擺） */
function stockOf({ kit, createToon, buildProduct }, ids, add) {
  const K = kit(createToon(), { low: true }), out = {};
  for (const id of ids) {
    const g = buildProduct(K, id), parts = (out[id] = []);
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.position) return;
      const at = arr(o.matrixWorld), scale = [0, 4, 8].map((i) => Math.hypot(...at.slice(i, i + 3))), { a, b } = o.geometry;
      add(printOf({ a, b }), o.geometry, { uv: false, uneven: Math.max(...scale) > Math.min(...scale) * 1.001, double: o.material.side === 2 });
      parts.push([a, b, ...o.material.recipe, +o.castShadow, +o.receiveShadow, at.map((v) => Math.round(v * 1e5) / 1e5)]);
    });
  }
  return out;
}
const printOf = ({ a, b }) => (b & 0x1fffff) * 4294967296 + (a >>> 0);

try { for (const name of process.argv.slice(2)) await exportPractice(name); } finally { rmSync(dir, { recursive: true, force: true }); }
