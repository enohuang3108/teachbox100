// 把 three.js 版城堡戰的場景匯出成自己的引擎讀的檔：public/launcher/cannon.bin
// 不會動的（地形、樹石、小屋）照材質合併、烘好位置；城堡每一塊磚與零件、大砲保留身分（之後開砲、打垮要用）。
// 先開 dev server（engine.js 在開發模式把場景掛在 window.__cannon），再：
//   node scripts/launcher/export-cannon.mjs <port>
import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { createPacker } from "./pack.mjs";

const port = process.argv[2] ?? "3100";
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (let i = 0; i < 60; i++) {
  try {
    await page.goto(`http://localhost:${port}/quiz/cannon`, { waitUntil: "load", timeout: 180000 });
    break;
  } catch {
    await new Promise((r) => setTimeout(r, 3000));
  }
}
await page.waitForFunction(() => window.__cannon, null, { timeout: 180000 });

const raw = await page.evaluate(() => {
  const { scene, field, sun } = window.__cannon.debug;
  const X = field.exportable;
  scene.updateMatrixWorld(true);
  const geos = new Map(), mats = new Map();
  const geoId = (g) => {
    if (!geos.has(g.uuid))
      geos.set(g.uuid, {
        id: geos.size,
        pos: Array.from(g.attributes.position.array),
        nor: Array.from(g.attributes.normal.array),
        idx: g.index ? Array.from(g.index.array) : null,
      });
    return geos.get(g.uuid).id;
  };
  const lin = (c) => [c.r, c.g, c.b];
  const matId = (m) => {
    if (!mats.has(m.uuid)) {
      const u = m.uniforms;
      mats.set(
        m.uuid,
        u?.uTop
          ? {
              id: mats.size, k: "toon", top: lin(u.uTop.value), left: lin(u.uLeft.value), right: lin(u.uRight.value),
              brick: u.uBrick.value, ao: u.uAO.value, aoBase: u.uAOBase.value, crack: u.uCrack.value, shade: u.uShade.value,
              tint: u.uTint.value, pane: u.uPane.value.toArray(), hole: lin(u.uHole.value), depth: u.uDepth.value,
            }
          : { id: mats.size, k: "basic", color: lin(m.color) },
      );
    }
    return mats.get(m.uuid).id;
  };
  const arr = (m) => Array.from(m.elements);
  const dynamicRoots = new Set(field.teams.flatMap((t) => [t.castle.root, t.cannon.g]));
  const isDynamic = (o) => { for (let p = o; p; p = p.parent) if (dynamicRoots.has(p)) return true; return false; };

  const statics = [], staticInst = [];
  scene.traverseVisible((o) => {
    if (!o.isMesh || isDynamic(o)) return;
    const base = { g: geoId(o.geometry), m: matId(o.material), cast: o.castShadow, receive: o.receiveShadow };
    if (o.isInstancedMesh) {
      const list = [], tmp = o.matrixWorld.clone(), im = o.matrixWorld.clone();
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); list.push(arr(tmp.copy(o.matrixWorld).multiply(im))); }
      staticInst.push({ ...base, matrices: list, colors: o.instanceColor ? Array.from(o.instanceColor.array).slice(0, o.count * 3) : null });
    } else statics.push({ ...base, matrix: arr(o.matrixWorld) });
  });

  // 會動的：照原本的父子關係存下來，每個節點有自己的區域矩陣。子節點的順序不能動（城堡零件用索引對到）
  const node = (o) => ({
    matrix: arr(o.matrix),
    ...(o.visible ? {} : { hidden: true }),
    ...(X.flags.includes(o) ? { flag: true } : {}),
    ...(field.teams.some((t) => t.cannon.barrel === o) ? { barrel: true } : {}),
    // 藤蔓只存產生參數（seed 等），worker 照同一套算法長出來（components/cannon-lite/ivy.ts）
    ...(o.isMesh ? { ...(o.geometry.userData.ivy ? { ivy: o.geometry.userData.ivy } : { g: geoId(o.geometry) }), m: matId(o.material), cast: o.castShadow, receive: o.receiveShadow } : {}),
    ...(o.isInstancedMesh ? { count: o.count, inst: Array.from(o.instanceMatrix.array).slice(0, o.count * 16), colors: o.instanceColor ? Array.from(o.instanceColor.array).slice(0, o.count * 3) : null } : {}),
    children: o.children.map(node),
  });
  const teams = field.teams.map((t) => {
    const c = t.castle;
    const tree = node(c.root);
    // 每一塊磚（重複擺放的第幾個）或零件（第幾個子物件）是哪一塊、靠誰撐著
    const ims = c.root.children.filter((o) => o.isInstancedMesh);
    const pieces = c.pieces.map((pc) => ({
      ...(pc.type === "inst" ? { type: "inst", im: c.root.children.indexOf(pc.im), idx: pc.idx } : { type: "mesh", child: c.root.children.indexOf(pc.m) }),
      p: pc.p.toArray(), supports: pc.supports.map((s) => c.pieces.indexOf(s)), need: pc.need,
    }));
    return {
      side: t.side,
      island: arr(t.island.g.matrixWorld),
      castleParent: arr(c.root.parent.matrixWorld),
      castle: tree,
      pieces,
      instancedChildren: ims.length,
      cannonParent: arr(t.cannon.g.parent.matrixWorld),
      cannon: node(t.cannon.g),
      targets: c.targets,
      tiers: t.island.tiers,
    };
  });
  const anyToon = [...mats.values()].find((m) => m.k === "toon");
  const toonMat = (() => { let found; scene.traverse((o) => { if (!found && o.material?.uniforms?.uSideRight) found = o.material; }); return found; })();
  // 特效用的形狀與材質（砲彈、煙、碎石、火舌、小人、大招）
  const prefabs = { geos: Object.fromEntries(Object.entries(X.geos).map(([k, g]) => [k, geoId(g)])), mats: Object.fromEntries(Object.entries(X.mats).map(([k, m]) => [k, matId(m)])) };
  return {
    prefabs, isl: X.isl, powerCam: X.powerCam,
    geos: [...geos.values()],
    mats: [...mats.values()],
    statics, staticInst, teams,
    sideRight: toonMat.uniforms.uSideRight.value.toArray(),
    shadowColor: toonMat.uniforms.uShadow.value.toArray(),
    light: {
      position: sun.getWorldPosition(sun.position.clone()).toArray(),
      target: sun.target.getWorldPosition(sun.position.clone()).toArray(),
      camera: { left: sun.shadow.camera.left, right: sun.shadow.camera.right, top: sun.shadow.camera.top, bottom: sun.shadow.camera.bottom, near: sun.shadow.camera.near, far: sun.shadow.camera.far },
      size: sun.shadow.mapSize.x, bias: sun.shadow.bias, normalBias: sun.shadow.normalBias, radius: sun.shadow.radius,
    },
    anyToon: !!anyToon,
  };
});
await browser.close();

// ---------- 在 node 這邊打包成二進位 ----------
const { push, weld, encode, batches, addBaked: addGeo, finish } = createPacker();
const addBaked = (g, m, cast, receive, matrix) => addGeo(raw.geos[g], m, cast, receive, matrix);

// 不會動的：照材質＋陰影設定合併，位置與法線先乘上世界矩陣
// 門窗的 shader 用物件自己的座標算凹進去的深度，不能烘成世界座標：保留成單獨的節點
const hasPane = (m) => raw.mats[m].k === "toon" && raw.mats[m].pane[0] > 0;
const staticNodes = raw.statics.filter((s) => hasPane(s.m)).map((s) => ({ g: s.g, m: s.m, cast: s.cast, receive: s.receive, matrix: push(Float32Array.from(s.matrix)) }));
for (const s of raw.statics) if (!hasPane(s.m)) addBaked(s.g, s.m, s.cast, s.receive, s.matrix);
const staticBatches = [...batches.values()].map((b) => ({ m: b.m, cast: b.cast, receive: b.receive, geo: encode(weld(b.pos, b.nor, b.idx)) }));
// 重複擺放的樹、石頭：形狀只存一份，加上每一棵的世界矩陣；畫的時候同一種一次畫完
const staticInstanced = raw.staticInst.map((s) => ({ g: s.g, m: s.m, cast: s.cast, receive: s.receive, count: s.matrices.length, inst: push(Float32Array.from(s.matrices.flat())), colors: s.colors ? push(Float32Array.from(s.colors)) : null }));

// 會動的會用到的形狀
const used = new Set([...raw.staticInst.map((s) => s.g), ...raw.statics.filter((s) => hasPane(s.m)).map((s) => s.g), ...Object.values(raw.prefabs.geos)]);
const walk = (n) => { if (n.g !== undefined) used.add(n.g); n.children.forEach(walk); };
raw.teams.forEach((t) => { walk(t.castle); walk(t.cannon); });
const shapes = {};
for (const g of used) { const geo = raw.geos[g]; shapes[g] = encode(weld(geo.pos, geo.nor, geo.idx)); }
// 節點的矩陣與重複擺放的矩陣放進二進位，JSON 只留位移
const packNode = (n) => ({
  matrix: push(Float32Array.from(n.matrix)),
  ...(n.hidden ? { hidden: true } : {}),
  ...(n.flag ? { flag: true } : {}),
  ...(n.barrel ? { barrel: true } : {}),
  ...(n.g !== undefined || n.ivy ? { ...(n.ivy ? { ivy: n.ivy } : { g: n.g }), m: n.m, cast: n.cast, receive: n.receive } : {}),
  ...(n.count !== undefined ? { count: n.count, inst: push(Float32Array.from(n.inst)), colors: n.colors ? push(Float32Array.from(n.colors)) : null } : {}),
  children: n.children.map(packNode),
});
const teams = raw.teams.map((t) => ({ ...t, castle: packNode(t.castle), cannon: packNode(t.cannon) }));

const header = { version: 1, prefabs: raw.prefabs, isl: raw.isl, powerCam: raw.powerCam, mats: raw.mats, staticBatches, staticInstanced, staticNodes, shapes, teams, sideRight: raw.sideRight, shadowColor: raw.shadowColor, light: raw.light };
const { packed, raw: rawSize, json: jsonSize, br: brSize } = finish(header);
mkdirSync("public/launcher", { recursive: true });
writeFileSync("public/launcher/cannon.bin", packed);
const hash = createHash("md5").update(packed).digest("hex").slice(0, 8);
mkdirSync("components/cannon-lite/generated", { recursive: true });
writeFileSync("components/cannon-lite/generated/scene.ts", `// scripts/launcher/export-cannon.mjs 產生，不要手改\nexport const CANNON_SCENE = "/launcher/cannon.bin?v=${hash}";\n`);
console.log(`cannon.bin 傳輸 ${Math.round(packed.length / 1024)} KB（解開 ${Math.round(rawSize / 1024)} KB；brotli 可到 ${Math.round(brSize / 1024)} KB）；合併 ${staticBatches.length} 批、重複擺放 ${staticInstanced.length} 組、門窗 ${staticNodes.length} 個、形狀 ${used.size} 種、JSON ${Math.round(jsonSize / 1024)} KB`);
