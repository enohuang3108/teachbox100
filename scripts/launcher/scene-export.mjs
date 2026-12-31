// 單元場景的通用匯出：把 three.js 版的場景變成自己引擎的場景檔（lib/gl/scene-file.ts 邊收邊畫）。
// 單元的 three.js 引擎在開發模式掛 window.__<名字>.exportable：
//   { scene, sun, cam,
//     dyn: [{ o, role, i?, extra? }],   會動的物件（照父子關係匯出成 lib/gl/node.ts 的樹，worker 照 role 找）
//     skip?: Object3D[],                執行時才有的（匯出當下剛好擺著的棋、特效）：不匯出，掛在會動的物件底下也一樣
//     mats?: { 名字: Material },        場景裡現在沒用到、但之後會換上的材質（例如連線時的格子）
//     extra?: () => object,             單元自己的資料（常數、表），原樣放進檔頭的 extra
//     exact?: true }                    toon 的形狀有壓扁過（三軸縮放不一樣）時照 three.js 的法線上色：這種與會動的都存法線，不用三角形現算
//   dyn 加 merge: true：有名字的節點留著，底下沒名字的（跟著走的零件）照材質併成一塊，繪製次數少很多
// 不會動的照材質合併烘好位置；開場畫面上看起來越大的越早送到。
//   node scripts/launcher/export-unit.mjs <單元> <port>
import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { createPacker } from "./pack.mjs";

/** 在瀏覽器裡跑（page.evaluate）：global 是 window 上的名字 */
export function extractScene(global) {
  const X = window[global].exportable;
  const { scene, sun, cam } = X;
  X.draw?.();
  scene.updateMatrixWorld(true);
  const geos = new Map(), mats = new Map(), skipped = {}, warn = [];
  const geoId = (g, withUv = false, smooth = false) => {
    const key = g.uuid + (withUv ? "|uv" : "") + (smooth ? "|n" : "");
    if (!geos.has(key))
      geos.set(key, { id: geos.size, pos: Array.from(g.attributes.position.array), nor: Array.from(g.attributes.normal.array), idx: g.index ? Array.from(g.index.array) : null, col: g.attributes.color?.itemSize === 3 ? Array.from(g.attributes.color.array) : null, uv: withUv && g.attributes.uv ? Array.from(g.attributes.uv.array) : null, ...(smooth ? { smooth } : {}) });
    return geos.get(key).id;
  };
  const textures = [], texIndex = new Map();
  const texId = (t) => {
    const img = t.image;
    if (!texIndex.has(img)) {
      let c = img;
      if (!(img instanceof HTMLCanvasElement)) { c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d").drawImage(img, 0, 0); }
      texIndex.set(img, textures.length);
      textures.push({ url: c.toDataURL("image/webp", 0.92), flipY: t.flipY });
    }
    return texIndex.get(img);
  };
  const lin = (c) => [c.r, c.g, c.b];
  /** 玻璃罩的邊緣光：引擎有同一支 shader（lib/gl/shaders.ts 的 RIM）。單元把材質取名 "rim" */
  const isRim = (m) => m.type === "ShaderMaterial" && m.name === "rim";
  const usable = (m) => {
    if (m.uniforms?.uTop || m.type === "MeshBasicMaterial" || m.type === "MeshLambertMaterial" || isRim(m)) return true;
    skipped[m.type] = (skipped[m.type] ?? 0) + 1;
    return false;
  };
  const matId = (m) => {
    if (!mats.has(m.uuid)) {
      const u = m.uniforms;
      mats.set(m.uuid, u?.uTop
        ? { id: mats.size, k: "toon", top: lin(u.uTop.value), left: lin(u.uLeft.value), right: lin(u.uRight.value), brick: u.uBrick.value, ao: u.uAO.value, aoBase: u.uAOBase.value, crack: u.uCrack.value, shade: u.uShade.value, tint: u.uTint.value, pane: u.uPane.value.toArray(), hole: lin(u.uHole.value), depth: u.uDepth.value, ...(m.defines?.CHECKER_TOP ? { checker: [...lin(u.uCheckerColor.value), u.uCheckerSize.value] } : {}) }
        : isRim(m) ? { id: mats.size, k: "rim", transparent: true }
        : {
            id: mats.size, k: m.type === "MeshLambertMaterial" ? "lambert" : "basic", color: lin(m.color ?? { r: 1, g: 1, b: 1 }),
            ...(m.map ? { map: texId(m.map) } : {}),
            ...(m.transparent ? { transparent: true, opacity: m.opacity } : {}), ...(m.side !== 0 ? { double: true } : {}), ...(m.depthTest ? {} : { noDepth: true }),
          });
      if (m.transparent && m.depthWrite) warn.push(`${m.type} 半透明但有寫深度：自己的引擎一律不寫`);
    }
    return mats.get(m.uuid).id;
  };
  const arr = (m) => Array.from(m.elements);
  const dynamic = new Set([...X.dyn.map((d) => d.o), ...(X.skip ?? [])]);
  const omit = new Set(X.skip ?? []);
  const underDynamic = (o) => { for (let p = o; p; p = p.parent) if (dynamic.has(p)) return true; return false; };

  const exact = (m) => !!X.exact && !!m.uniforms?.uTop;
  /** 幾個網格照 from 的座標併成一個形狀 */
  const joined = (list, from) => {
    // 一路乘區域矩陣：縮成 0 的關節（還沒張開的）沒有反矩陣
    const relative = (o) => { const m = o.matrix.clone(); for (let p = o.parent; p !== from; p = p.parent) m.premultiply(p.matrix); return m; };
    const out = { id: geos.size, pos: [], nor: [], idx: null, col: null, uv: null, smooth: exact([list[0].material].flat()[0]) }, colored = list.some((o) => o.geometry.attributes.color);
    if (colored) out.col = [];
    for (const o of list) {
      const m = relative(o), g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, e = m.elements;
      const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
      for (let i = 0; i < p.count; i++) {
        const [x, y, z, a, b, d] = [p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)];
        out.pos.push(...[0, 1, 2].map((k) => e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]));
        const v = [0, 1, 2].map((k) => e[k] * a + e[4 + k] * b + e[8 + k] * d), l = Math.hypot(...v) || 1;
        out.nor.push(v[0] / l, v[1] / l, v[2] / l);
        if (colored) out.col.push(...(c ? [c.getX(i), c.getY(i), c.getZ(i)] : [1, 1, 1]));
      }
    }
    geos.set(`joined${out.id}`, out);
    return out.id;
  };
  const uneven = (m) => { const e = m.elements, s = [0, 4, 8].map((k) => Math.hypot(e[k], e[k + 1], e[k + 2])); return Math.max(...s) > Math.min(...s) * 1.001; };

  // ---------- 會動的：照父子關係（TRS）匯出 ----------
  const ser = (o) => {
    if (o.rotation.order !== "XYZ") warn.push(`${o.name || o.type} 的旋轉順序是 ${o.rotation.order}`);
    const m = o.isMesh ? [o.material].flat()[0] : null;
    return {
      name: o.name, p: o.position.toArray(), r: [o.rotation.x, o.rotation.y, o.rotation.z], s: o.scale.toArray(), v: o.visible,
      ...(m && usable(m) ? {
        mesh: {
          g: geoId(o.geometry, !!m.map, exact(m)), m: matId(m), cast: o.castShadow, receive: o.receiveShadow, wm: arr(o.matrixWorld), ...(o.renderOrder ? { order: o.renderOrder } : {}),
          ...(o.isInstancedMesh ? { count: o.count, inst: Array.from(o.instanceMatrix.array.slice(0, o.count * 16)), colors: o.instanceColor ? Array.from(o.instanceColor.array.slice(0, o.count * 3)) : null } : {}),
        },
      } : {}),
      children: o.children.filter((c) => !omit.has(c)).map(ser),
    };
  };
  const named = (o) => !!o.name || o.children.some(named);
  const merged = (o) => {
    const own = ser({ ...pick(o), children: [] }), parts = new Map(), kids = [];
    const visit = (c) => {
      if (omit.has(c)) return;
      if (named(c)) { kids.push(merged(c)); return; }
      const m = c.isMesh ? [c.material].flat()[0] : null;
      if (m && usable(m)) { const key = [matId(m), c.castShadow, c.receiveShadow, c.renderOrder].join(); parts.set(key, [...(parts.get(key) ?? []), c]); }
      c.children.forEach(visit);
    };
    o.children.forEach(visit);
    const still = { name: "", p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1], v: true, children: [] };
    for (const list of parts.values()) {
      const [first] = list;
      kids.push({ ...still, mesh: { g: joined(list, o), m: matId([first.material].flat()[0]), cast: first.castShadow, receive: first.receiveShadow, wm: arr(o.matrixWorld), ...(first.renderOrder ? { order: first.renderOrder } : {}) } });
    }
    return { ...own, children: kids };
  };
  const pick = (o) => ({ name: o.name, type: o.type, rotation: o.rotation, position: o.position, scale: o.scale, visible: o.visible, isMesh: o.isMesh, material: o.material, geometry: o.geometry, castShadow: o.castShadow, receiveShadow: o.receiveShadow, renderOrder: o.renderOrder, matrixWorld: o.matrixWorld, isInstancedMesh: o.isInstancedMesh, count: o.count, instanceMatrix: o.instanceMatrix, instanceColor: o.instanceColor });
  // 藏起來的（提示用的淡棋、範本）也要匯出：用 traverse 不用 traverseVisible
  const nodes = X.dyn.map((d) => ({ role: d.role, i: d.i ?? 0, ...(d.extra ? { extra: d.extra } : {}), parent: arr(d.o.parent.matrixWorld), tree: d.merge ? merged(d.o) : ser(d.o) }));

  // ---------- 不會動的 ----------
  const statics = [], staticInst = [];
  scene.traverseVisible((o) => {
    if (!o.isMesh || underDynamic(o)) return;
    const m = [o.material].flat()[0];
    if (!usable(m)) return;
    const base = { g: geoId(o.geometry, !!m.map, isRim(m)), m: matId(m), cast: o.castShadow, receive: o.receiveShadow, ...(o.renderOrder ? { order: o.renderOrder } : {}) };
    if (o.isInstancedMesh || m.map || o.renderOrder || m.transparent) {
      const im = o.matrixWorld.clone(), tmp = o.matrixWorld.clone(), matrices = [], colors = [];
      for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
        if (o.isInstancedMesh) o.getMatrixAt(i, im); else im.identity();
        matrices.push(arr(tmp.copy(o.matrixWorld).multiply(im)));
        if (o.instanceColor) colors.push(...Array.from(o.instanceColor.array.slice(i * 3, i * 3 + 3)));
      }
      staticInst.push({ ...base, matrices, colors: o.instanceColor ? colors : null });
    } else if (exact(m) && uneven(o.matrixWorld)) statics.push({ ...base, g: joined([o], scene), matrix: arr(scene.matrixWorld) });
    else statics.push({ ...base, matrix: arr(o.matrixWorld) });
  });

  const extraMats = Object.fromEntries(Object.entries(X.mats ?? {}).map(([k, m]) => [k, matId(m)]));
  let toonMat, hemiLight;
  scene.traverse((o) => { if (!toonMat && o.material?.uniforms?.uSideRight) toonMat = o.material; if (o.isHemisphereLight) hemiLight = o; });
  const c = sun.shadow.camera;
  return {
    geos: [...geos.values()], mats: [...mats.values()], textures, statics, staticInst, nodes, named: extraMats, skipped, warn,
    extra: X.extra?.() ?? null,
    ...(toonMat ? { sideRight: toonMat.uniforms.uSideRight.value.toArray(), shadowColor: toonMat.uniforms.uShadow.value.toArray() } : {}),
    ...(hemiLight ? { lights: { sky: lin(hemiLight.color), ground: lin(hemiLight.groundColor), hemi: hemiLight.intensity, sun: sun.intensity } } : {}),
    camera: { fov: cam.fov, near: cam.near, far: cam.far },
    vp: arr(cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse)),
    light: {
      position: sun.getWorldPosition(sun.position.clone()).toArray(), target: sun.target.getWorldPosition(sun.position.clone()).toArray(),
      camera: { left: c.left, right: c.right, top: c.top, bottom: c.bottom, near: c.near, far: c.far },
      size: sun.shadow.mapSize.x, bias: sun.shadow.bias, normalBias: sun.shadow.normalBias, radius: sun.shadow.radius,
    },
  };
}

/** node 這邊：打包成一個檔。items 照開場畫面上的面積排（大的先送） */
export function packScene(raw) {
  const vp = raw.vp;
  const project = (x, y, z) => { const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; return [(vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w, (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w, w]; };
  const clampN = (v) => Math.max(-1.05, Math.min(1.05, v));
  const area = (P, I) => {
    let sum = 0;
    for (let k = 0; k < I.length; k += 3) {
      const [a, b, c] = [I[k], I[k + 1], I[k + 2]].map((i) => project(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
      if (a[2] <= 0 || b[2] <= 0 || c[2] <= 0) continue;
      const cross = (clampN(b[0]) - clampN(a[0])) * (clampN(c[1]) - clampN(a[1])) - (clampN(b[1]) - clampN(a[1])) * (clampN(c[0]) - clampN(a[0]));
      if (cross > 0) sum += cross / 2;
    }
    return sum;
  };
  const mul4 = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
  const indexOf = (geo) => geo.idx ?? Array.from({ length: geo.pos.length / 3 }, (_, i) => i);
  const placed = (geo, m) => { const P = []; for (let i = 0; i < geo.pos.length; i += 3) P.push(...mul4(m, geo.pos[i], geo.pos[i + 1], geo.pos[i + 2])); return P; };
  const meshesOf = (t, out = []) => { if (t.mesh) out.push(t.mesh); for (const c of t.children) meshesOf(c, out); return out; };

  const packer = createPacker({ flat: true, compress: true });
  const { push, encodeGeo, encodeBatch, batches, addBaked, finish } = packer;
  for (const s of raw.statics) addBaked(raw.geos[s.g], s.m, s.cast, s.receive, s.matrix);
  const items = [];
  for (const b of batches.values()) items.push({ kind: "batch", b, score: area(b.pos, b.idx) });
  for (const s of raw.staticInst) { const geo = raw.geos[s.g], I = indexOf(geo); items.push({ kind: "inst", s, score: s.matrices.reduce((a, m) => a + area(placed(geo, m), I), 0) }); }
  for (const n of raw.nodes) items.push({ kind: "node", n, score: meshesOf(n.tree).reduce((a, m) => a + area(placed(raw.geos[m.g], m.wm), indexOf(raw.geos[m.g])), 0) });
  items.sort((a, b) => b.score - a.score);

  // 同一個形狀在不同節點（兩隊的旗、九格的淡棋）只存一份
  const shared = new Map();
  const geoOnce = (g) => { if (!shared.has(g)) shared.set(g, encodeGeo(raw.geos[g])); return shared.get(g); };
  const encodeTree = (t) => ({
    name: t.name, p: t.p, r: t.r, s: t.s, v: t.v,
    ...(t.mesh ? {
      mesh: {
        geo: geoOnce(t.mesh.g), m: t.mesh.m, cast: t.mesh.cast, receive: t.mesh.receive, ...(t.mesh.order ? { order: t.mesh.order } : {}),
        ...(t.mesh.count ? { count: t.mesh.count, inst: push(Float32Array.from(t.mesh.inst)), colors: t.mesh.colors ? push(Float32Array.from(t.mesh.colors)) : null } : {}),
      },
    } : {}),
    children: t.children.map(encodeTree),
  });
  const out = [];
  for (const it of items) {
    if (it.kind === "batch") out.push({ t: "d", m: it.b.m, cast: it.b.cast, receive: it.b.receive, geo: encodeBatch(it.b), end: packer.offset });
    else if (it.kind === "inst") {
      const s = it.s, geo = geoOnce(s.g);
      const inst = push(Float32Array.from(s.matrices.flat())), colors = s.colors ? push(Float32Array.from(s.colors)) : null;
      out.push({ t: "d", m: s.m, cast: s.cast, receive: s.receive, geo, count: s.matrices.length, inst, colors, ...(s.order ? { order: s.order } : {}), end: packer.offset });
    } else out.push({ t: "n", role: it.n.role, i: it.n.i, ...(it.n.extra ? { extra: it.n.extra } : {}), parent: it.n.parent, tree: encodeTree(it.n.tree), end: packer.offset });
  }
  const textures = raw.textures.map((t) => { const bytes = Buffer.from(t.url.split(",")[1], "base64"); return { at: push(new Uint8Array(bytes)), length: bytes.length, flipY: t.flipY }; });
  const header = {
    version: 1, mats: raw.mats, items: out, textures, named: raw.named, extra: raw.extra,
    sideRight: raw.sideRight, shadowColor: raw.shadowColor, light: raw.light, lights: raw.lights, camera: raw.camera,
  };
  const result = finish(header);
  const tris = out.reduce((a, d) => a + (d.geo ? (d.geo.i / 3) * (d.count ?? 1) : 0), 0);
  return { ...result, summary: `${out.filter((d) => d.t === "d").length} 批 ${tris} 三角形、${out.filter((d) => d.t === "n").length} 個會動的` };
}

/**
 * 開 dev server 上的 three.js 版、等 window[global].exportable、匯出、寫檔：
 * public/launcher/<name>.bin 與 components/<name>-lite/generated/scene.ts（SCENE、SCENE_SIZE）
 */
export async function exportUnit({ name, path, global, port, viewport = { width: 1920, height: 1080 }, prepare }) {
  const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 300)));
  for (let i = 0; i < 60; i++) {
    try { await page.goto(`http://localhost:${port}${path}`, { waitUntil: "load", timeout: 180000 }); break; } catch { await new Promise((r) => setTimeout(r, 3000)); }
  }
  // 等不到就把頁面的錯誤印出來：最常見是 dev 編不過（新單元的 generated/ 還沒有檔）
  await page.waitForFunction((g) => window[g]?.exportable, global, { timeout: 45000 }).catch(async () => {
    const overlay = await page.evaluate(() => document.querySelector("nextjs-portal")?.shadowRoot?.textContent?.slice(0, 600) ?? "").catch(() => "");
    await browser.close();
    throw new Error(`等不到 window.${global}.exportable\n${errors.slice(0, 3).join("\n")}\n${overlay}`);
  });
  await page.waitForTimeout(1500);
  if (prepare) await prepare(page);
  const raw = await page.evaluate(extractScene, global);
  await browser.close();
  if (raw.warn.length) console.warn("注意：", [...new Set(raw.warn)].join("；"));
  const result = packScene(raw);
  mkdirSync("public/launcher", { recursive: true });
  writeFileSync(`public/launcher/${name}.bin`, result.packed);
  const hash = createHash("md5").update(result.packed).digest("hex").slice(0, 8);
  mkdirSync(`components/${name}-lite/generated`, { recursive: true });
  writeFileSync(
    `components/${name}-lite/generated/scene.ts`,
    `// scripts/launcher/export-unit.mjs 產生，不要手改\nexport const SCENE = "/launcher/${name}.bin?v=${hash}";\n/** 解開後的大小：worker 先開好這麼大的空間，邊收邊填 */\nexport const SCENE_SIZE = ${result.raw};\n`,
  );
  console.log(`${name}.bin 傳輸 ${Math.round(result.packed.length / 1024)} KB（解開 ${Math.round(result.raw / 1024)} KB；JSON ${Math.round(result.json / 1024)} KB）：${result.summary}`);
  if (Object.keys(raw.skipped).length) console.log(`略過（自己的引擎還不會畫）：${JSON.stringify(raw.skipped)}`);
  return raw;
}
