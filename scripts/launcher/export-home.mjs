// 把 three.js 版首頁匯出成自己的引擎讀的兩個檔（scripts/launcher/pack.mjs 的格式）：
// - public/launcher/home-first.bin：開場看得到的（照畫面上看起來多大排序，worker 收到一份畫一份）＋火車
// - public/launcher/home-rest.bin：整座世界其餘的部分，開場畫完才抓
// 不會動的烘成一大批；會動的（火車、鋪軌的每一節、擋路的樹石、車站旗子）照 three.js 的父子關係匯出成場景樹（lib/gl/node.ts），
// 動畫程式照抄 three.js 版。鐵軌曲線取樣成表，捲動的時間軸資料一起帶。
// 先開 dev server（scene.js 在開發模式把場景掛在 window.__home），再：
//   node scripts/launcher/export-home.mjs <port>
import { chromium } from "@playwright/test";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { createPacker } from "./pack.mjs";
import { extractField, packField } from "./field.mjs";
import { fieldThemes, homeThemes } from "./home-themes.mjs";

const port = process.argv[2] ?? "3100";
// 白板與筆電常見的長寬比；比 13:10 窄的版面（字在上、島在下）之後再收
const VIEWPORTS = [[1920, 1080], [1440, 900], [1366, 768], [1600, 1200]];
const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu"] });
/** 六套配色（components/home/theme-key.ts）：形狀都一樣，只差顏色。每一套各蓋一次，形狀取第一套的，顏色逐一對起來 */
const THEMES = ["winter", "spring", "summer", "autumn", "canyon", "night"];
async function openHome(theme) {
  const page = await (await browser.newContext({ viewport: { width: VIEWPORTS[0][0], height: VIEWPORTS[0][1] } })).newPage();
  await page.addInitScript((key) => localStorage.setItem("home-theme", key), theme);
  await page.goto(`http://localhost:${port}/three/home`, { waitUntil: "load", timeout: 180000 });
  // 三站的玩具在畫面出來後才在背景蓋：等蓋完
  await page.waitForFunction(() => window.__home && performance.getEntriesByName("home:furnished").length, null, { timeout: 180000 });
  await page.waitForTimeout(1000);
  return page;
}
const page = await openHome(THEMES[0]);

// 每種長寬比：開場那一格看得到哪些物件（重複擺放的記到每一份）
const seen = {};
for (const [width, height] of VIEWPORTS) {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(800);
  const ids = await page.evaluate(() => {
    const { scene, cam, draw } = window.__home;
    window.scrollTo(0, 0);
    draw(performance.now(), 0.001);
    scene.updateMatrixWorld(true);
    const e = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse).elements;
    const planes = [[3, 0, 1], [3, 0, -1], [3, 1, 1], [3, 1, -1], [3, 2, 1], [3, 2, -1]].map(([w, a, s]) => {
      const p = [0, 1, 2, 3].map((c) => e[c * 4 + w] + s * e[c * 4 + a]);
      const l = Math.hypot(p[0], p[1], p[2]);
      return p.map((v) => v / l);
    });
    const inside = (c, r) => planes.every((p) => p[0] * c.x + p[1] * c.y + p[2] * c.z + p[3] > -r);
    const hit = {}, order = new Map(); // 記第幾個物件，不記 uuid：每一套配色都用得上
    scene.traverse((o) => order.set(o, order.size));
    scene.traverseVisible((o) => {
      if (!o.isMesh) return;
      const g = o.geometry;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const n = o.isInstancedMesh ? o.count : 1, im = o.matrixWorld.clone(), wm = o.matrixWorld.clone();
      for (let i = 0; i < n; i++) {
        if (o.isInstancedMesh) { o.getMatrixAt(i, im); wm.copy(o.matrixWorld).multiply(im); } else wm.copy(o.matrixWorld);
        const c = g.boundingSphere.center.clone().applyMatrix4(wm), r = g.boundingSphere.radius * wm.getMaxScaleOnAxis();
        if (r > 0 && inside(c, r)) (hit[order.get(o)] ??= []).push(i);
      }
    });
    return hit;
  });
  for (const [k, list] of Object.entries(ids)) seen[k] = [...new Set([...(seen[k] ?? []), ...list])];
}
// 開場鏡頭：寬版（≥ 13:10，字左島右）與窄版（字上島下）各記一組，worker 照畫面長寬比自己算（scene.js 的 placeOpen）
const poseAt = async (width, height) => {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(800);
  return page.evaluate(() => { const o = window.__home.layout().open; return { f: o.f.toArray(), az: o.az, el: o.el, d: o.d, ox: o.ox, oy: o.oy }; });
};
const narrow = await poseAt(1000, 1000);
const wide = await poseAt(VIEWPORTS[0][0], VIEWPORTS[0][1]);

const capture = (page) => page.evaluate((seen) => {
  const h = window.__home, { scene, cam, draw, sun, world: w } = h;
  window.scrollTo(0, 0);
  draw(performance.now(), 0.001);
  scene.updateMatrixWorld(true);
  const geos = new Map(), mats = new Map(), skipped = {}, warn = [], order = new Map();
  scene.traverse((o) => order.set(o, order.size));
  /** withUv：有貼圖的才帶貼圖座標（其他的不帶，檔案小一點） */
  const geoId = (g, withUv = false) => {
    const key = g.uuid + (withUv ? "|uv" : "");
    if (!geos.has(key))
      geos.set(key, { id: geos.size, pos: Array.from(g.attributes.position.array), nor: Array.from(g.attributes.normal.array), idx: g.index ? Array.from(g.index.array) : null, col: g.attributes.color?.itemSize === 3 ? Array.from(g.attributes.color.array) : null, uv: withUv && g.attributes.uv ? Array.from(g.attributes.uv.array) : null });
    return geos.get(key).id;
  };
  // 貼圖：畫布或圖片轉成 webp（worker 用 createImageBitmap 解）；扭蛋的紙籤是執行時才寫字的，不匯出
  const gacha = h.units[3]?.parts, paperMat = gacha?.M.paper.material;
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
  const matId = (m) => {
    if (!mats.has(m.uuid)) {
      const u = m.uniforms;
      mats.set(m.uuid, u?.uTop
        ? { id: mats.size, k: "toon", top: lin(u.uTop.value), left: lin(u.uLeft.value), right: lin(u.uRight.value), brick: u.uBrick.value, ao: u.uAO.value, aoBase: u.uAOBase.value, crack: u.uCrack.value, shade: u.uShade.value, tint: u.uTint.value, pane: u.uPane.value.toArray(), hole: lin(u.uHole.value), depth: u.uDepth.value, ...(m.defines?.CHECKER_TOP ? { checker: [...lin(u.uCheckerColor.value), u.uCheckerSize.value] } : {}) }
        : m.type === "ShaderMaterial" && m.fragmentShader.includes("smoothstep(.62")
          ? { id: mats.size, k: "rim", transparent: true }
          : {
              id: mats.size, k: m.type === "MeshLambertMaterial" ? "lambert" : "basic", color: lin(m.color ?? { r: 1, g: 1, b: 1 }),
              ...(m === paperMat ? { map: -1 } : m.map ? { map: texId(m.map) } : {}),
              ...(m.transparent ? { transparent: true, opacity: m.opacity } : {}), ...(m.side !== 0 ? { double: true } : {}),
            });
    }
    return mats.get(m.uuid).id;
  };
  /** 自己的引擎還不會畫的材質：先略過，記下來 */
  const usable = (m) => {
    if (m.uniforms?.uTop || m.type === "MeshBasicMaterial" || m.type === "MeshLambertMaterial" || (m.type === "ShaderMaterial" && m.fragmentShader.includes("smoothstep(.62"))) return true;
    skipped[m.type] = (skipped[m.type] ?? 0) + 1;
    return false;
  };
  const hasMap = (m) => !!m.map || m === paperMat;
  const arr = (m) => Array.from(m.elements);

  // ---------- 會動的：照父子關係匯出 ----------
  const dyn = [
    ...w.cars.map((o, i) => ({ o, role: "car", i })),
    ...w.line.laid.map((o, i) => ({ o, role: "laid", i })),
    // 樹石的 i 是它擋在第幾節鐵軌（鋪到那一節就縮掉）
    ...w.rail.blocks.map((b) => ({ o: b.o, role: "block", i: b.i, s: b.s.toArray() })),
    { o: w.rail.flag, role: "flag", i: 0 },
    // 瀑布上往下流的反光（valley.js 的 stream）：開場那一道＋下游四層
    ...[h.desk.waterfall, ...w.rivers].flatMap((r) => r.lines.map(({ line, offset }) => ({ o: line, role: "glint", i: 0, extra: { offset, fall: r.fall } }))),
    // 佈景裡左右擺動的（scenery.js 的 moving）
    ...h.props().moving.map((o, i) => ({ o, role: "sway", i, extra: { top: o === h.props().top } })),
    // 大富翁站：24 格（捲進來時一格格翻開）、熱氣球、骰子、三個棋子
    ...h.units[2].parts.tiles.map((t, i) => ({ o: t.o, role: "tile", i })),
    { o: h.units[2].parts.B, role: "balloon", i: 0 },
    { o: h.units[2].parts.D, role: "dice", i: 0 },
    ...h.units[2].parts.tokens.map((t, i) => ({ o: t.o, role: "token", i, extra: { at: t.at, off: t.off } })),
    // 扭蛋站：罩子裡的扭蛋（上下兩半各一批）、旋鈕、掉出來那顆、紙籤、反光、轉盤
    { o: gacha.IT, role: "capsTop", i: 0 }, { o: gacha.IB, role: "capsBottom", i: 0 },
    { o: gacha.M.crank, role: "crank", i: 0 }, { o: gacha.M.one, role: "capsule", i: 0 }, { o: gacha.M.paper, role: "paper", i: 0 },
    { o: gacha.M.shineG, role: "shine", i: 0 }, { o: gacha.wheel, role: "wheel", i: 0 },
    // 開場檯面上的骰子：點了會翻滾（models.js 的 plinth）
    { o: h.desk.die, role: "deskDie", i: 0 },
  ];
  // 掉出來那顆的零件要在 worker 裡找得到：取名字
  Object.assign(gacha.M.lid, { name: "lid" }); Object.assign(gacha.M.lidM, { name: "lidM" }); Object.assign(gacha.M.lidInM, { name: "lidIn" }); Object.assign(gacha.M.lidLipM, { name: "lidLip" });
  // 兩座城堡與砲台由 field.mjs 另外匯出（home-field.bin，worker 用城堡戰的 game.ts 開砲、打垮、長回來）
  // 人與羊（folk.js）：關節一棵樹、每種部位一批重複擺放，worker 照抄 tick 每格寫回；不算不會動的
  const people = h.people;
  const dynamic = new Set([...dyn.map((d) => d.o), ...h.field.teams.flatMap((t) => [t.castle.root, t.cannon.g]), ...people.sets.map((x) => x.im)]);
  const underDynamic = (o) => { for (let p = o; p; p = p.parent) if (dynamic.has(p)) return true; return false; };
  // 城堡戰的特效（砲彈、煙、碎石）：執行時才出現，不是場景的一部分。目錄方塊是 Lambert，usable 會擋掉
  const effects = new Set(Object.values(h.field.exportable.geos).map((g) => g.uuid));
  // 目錄方塊與背景飄的方塊（Lambert 的重複擺放）：跟著 DOM 卡片，另外做
  const transient = (o) => effects.has(o.geometry.uuid) || (o.isInstancedMesh && [o.material].flat()[0].type === "MeshLambertMaterial");
  const ser = (o) => {
    if (o.rotation.order !== "XYZ") warn.push(`${o.name || o.type} 的旋轉順序是 ${o.rotation.order}`);
    const m = o.isMesh ? [o.material].flat()[0] : null;
    return {
      name: o.name, p: o.position.toArray(), r: [o.rotation.x, o.rotation.y, o.rotation.z], s: o.scale.toArray(), v: o.visible,
      ...(m && usable(m) ? {
        mesh: {
          g: geoId(o.geometry, hasMap(m)), m: matId(m), cast: o.castShadow, receive: o.receiveShadow, wm: arr(o.matrixWorld), ...(o.renderOrder ? { order: o.renderOrder } : {}),
          ...(o.isInstancedMesh ? { count: o.count, inst: Array.from(o.instanceMatrix.array.slice(0, o.count * 16)), colors: o.instanceColor ? Array.from(o.instanceColor.array.slice(0, o.count * 3)) : null } : {}),
        },
      } : {}),
      children: o.children.map(ser),
    };
  };
  // 擋路的樹石：鋪到就縮掉，先照原本的大小記下來
  const nodes = dyn.filter((d) => d.role !== "laid" && d.role !== "car").map((d) => ({ role: d.role, i: d.i, ...(d.extra ? { extra: d.extra } : {}), parent: arr(d.o.parent.matrixWorld), tree: { ...ser(d.o), ...(d.s ? { s: d.s } : {}) } }));

  // ---------- 不會動的（在讓鋪軌整條鋪好之前記，免得鋪軌的煙也被當成場景） ----------
  const statics = [], staticInst = [];
  scene.traverseVisible((o) => {
    if (!o.isMesh || underDynamic(o) || transient(o)) return;
    const m = [o.material].flat()[0];
    if (!usable(m)) return;
    const base = { g: geoId(o.geometry, hasMap(m)), m: matId(m), cast: o.castShadow, receive: o.receiveShadow, ...(o.renderOrder ? { order: o.renderOrder } : {}) };
    if (o.isInstancedMesh || hasMap(m) || o.renderOrder) {
      // 開場看得到的那幾份放第一個檔，其餘放第二個
      const im = o.matrixWorld.clone(), tmp = o.matrixWorld.clone(), parts = { first: { matrices: [], colors: [] }, rest: { matrices: [], colors: [] } };
      // 有貼圖、有指定順序的單一物件也走這裡（一份），貼圖座標與順序才留得住
      const inFirst = new Set(seen[order.get(o)] ?? []), count = o.isInstancedMesh ? o.count : 1;
      for (let i = 0; i < count; i++) {
        const part = parts[inFirst.has(i) ? "first" : "rest"];
        if (o.isInstancedMesh) o.getMatrixAt(i, im); else im.identity();
        part.matrices.push(arr(tmp.copy(o.matrixWorld).multiply(im)));
        if (o.instanceColor) part.colors.push(...Array.from(o.instanceColor.array.slice(i * 3, i * 3 + 3)));
      }
      for (const [file, part] of Object.entries(parts)) if (part.matrices.length) staticInst.push({ ...base, file, matrices: part.matrices, colors: o.instanceColor ? part.colors : null });
    } else statics.push({ ...base, file: seen[order.get(o)] ? "first" : "rest", matrix: arr(o.matrixWorld) });
  });

  // 鋪軌：讓整條都鋪好，記下每一節停好的位置（worker 照車頭位置再收起來）
  for (let k = 0; k < 4; k++) w.rail.tick(0, 5, 1e9);
  scene.updateMatrixWorld(true);
  for (const d of dyn.filter((d) => d.role === "laid" || d.role === "car")) nodes.push({ role: d.role, i: d.i, parent: arr(d.o.parent.matrixWorld), tree: ser(d.o) });

  // ---------- 人與羊：關節（父子關係＋TRS）、每種部位的形狀與顏色、每個人的參數 ----------
  people.stage.updateMatrixWorld(true);
  const joints = [], jointIndex = new Map();
  people.stage.traverse((o) => { jointIndex.set(o, joints.length); joints.push({ parent: o === people.stage ? -1 : jointIndex.get(o.parent), p: o.position.toArray(), r: [o.rotation.x, o.rotation.y, o.rotation.z], s: o.scale.toArray() }); });
  const J = (o) => (o ? jointIndex.get(o) : -1);
  const folk = {
    // stage 本身不在場景裡：關節的矩陣是相對 root（掛在 land 上，重複擺放就畫在 root 底下）
    parent: arr(people.root.matrixWorld),
    joints,
    sets: people.sets.map(({ im, list }) => ({ g: geoId(im.geometry), m: matId(im.material), cast: im.castShadow, colors: Array.from(im.instanceColor.array.slice(0, list.length * 3)), joints: list.map((n) => J(n.o)) })),
    actors: people.actors.map((a) => ({
      // 首頁已經走動過，重播第一步要從原先的朝向開始。
      ...(a.kind ? { kind: a.kind } : {}),
      root: J(a.root), body: J(a.body), top: J(a.top), neck: J(a.neck), legs: a.legs.map(J), arms: a.arms.map(J),
      home: a.home.toArray(), turn: a.startTurn ?? a.turn, phase: a.phase, to: a.to ? a.to.toArray() : null, pose: a.pose ?? null, sheep: !!a.sheep, duck: !!a.duck,
    })),
  };

  // ---------- 鐵軌曲線（land 的座標）、捲動時間軸 ----------
  const STEP = 0.5, N = Math.ceil(w.line.length / STEP) + 1, line = [];
  for (let k = 0; k < N; k++) { const p = w.line.at(Math.min(w.line.length, k * STEP)); line.push(p.x, p.y, p.z, p.turn, p.pitch); }
  const toonMat = (() => { let found; scene.traverse((o) => { if (!found && o.material?.uniforms?.uSideRight) found = o.material; }); return found; })();
  const c = sun.shadow.camera;
  let hemiLight; scene.traverse((o) => { if (o.isHemisphereLight) hemiLight = o; });
  // ---------- 兩站玩具的資料（models.js 的 monopolyIsland、gachaIsland 的 tick 要用） ----------
  const mono = h.units[2].parts, gg = h.groups[3], gm = gacha.M;
  const toys = {
    monopoly: { cells: mono.cells, rest: mono.REST.toArray(), faces: mono.faces, y0: mono.y0, at: h.groups[2].position.toArray() },
    gacha: {
      caps: gacha.caps.map((x) => ({ p: x.p.toArray(), q: x.q.toArray() })), cols: gm.cols, end: gm.END.toArray(), PW: gm.PW, PH: gm.PH, x: gm.x, z: gm.z,
      machineInv: arr(gm.root.matrixWorld.clone().invert()), groupInv: arr(gg.matrixWorld.clone().invert()),
      lids: gm.lidMats.map((_, i) => [matId(gm.lidMats[i]), matId(gm.lidIn[i]), matId(gm.lidLip[i])]),
      paper: matId(gm.paper.material),
    },
  };
  // ---------- 目錄方塊、背景飄的方塊（scene.js 的 stepBlocks、stepDrift）、點擊的範圍 ----------
  const F = h.flock;
  const flock = {
    g: geoId(F.blockMesh.geometry), m: matId(F.blockMesh.material),
    blocks: F.blocks.map((b) => ({ axis: b.axis.toArray(), color: lin(b.color) })),
    drifts: F.drifts.map((d, i) => ({ x: d.x, y: d.y, d: d.d, size: d.size, axis: d.axis.toArray(), a: d.a, w: d.w, phase: d.phase, color: Array.from(F.driftMesh.instanceColor.array.slice(i * 3, i * 3 + 3)) })),
    hits: F.HITS.map((x) => ({ i: x.i, side: x.side ?? null, min: x.box.min.toArray(), max: x.box.max.toArray() })),
    groups: h.groups.map((g) => g.position.toArray()),
  };
  return {
    toys, textures, flock,
    lights: { sky: lin(hemiLight.color), ground: lin(hemiLight.groundColor), hemi: hemiLight.intensity, sun: sun.intensity },
    geos: [...geos.values()], mats: [...mats.values()], statics, staticInst, nodes, folk, skipped, warn,
    sideRight: toonMat.uniforms.uSideRight.value.toArray(), shadowColor: toonMat.uniforms.uShadow.value.toArray(),
    camera: { fov: cam.fov, near: cam.near, far: cam.far },
    vp: arr(cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse)),
    light: {
      position: sun.getWorldPosition(sun.position.clone()).toArray(), target: sun.target.getWorldPosition(sun.position.clone()).toArray(),
      camera: { left: c.left, right: c.right, top: c.top, bottom: c.bottom, near: c.near, far: c.far },
      size: sun.shadow.mapSize.x, bias: sun.shadow.bias, normalBias: sun.shadow.normalBias, radius: sun.shadow.radius,
    },
    track: h.track,
    consts: w.consts,
    line: { step: STEP, n: N, data: line },
  };
}, seen);
const captureField = (page) => page.evaluate(extractField, "home");
// 城堡被打中時逃跑的人偶（folk.js 的 runaway）：紅隊、藍隊各一個形狀，頂點色上色
const captureRunner = (page) => page.evaluate(() => {
  const shapes = [];
  for (const side of [-1, 1]) window.__home.runner({ mat: () => null, mesh: (geo) => { shapes.push(geo); return {}; } }, side);
  return shapes.map((g) => ({ pos: Array.from(g.attributes.position.array), nor: Array.from(g.attributes.normal.array), idx: g.index ? Array.from(g.index.array) : null, col: Array.from(g.attributes.color.array) }));
});
// 兩套一起蓋：一次開六個場景顯示卡會太忙
const shots = [];
for (let i = 0; i < THEMES.length; i += 2)
  shots.push(...(await Promise.all(THEMES.slice(i, i + 2).map(async (theme, k) => {
    const own = i + k ? await openHome(theme) : page;
    const shot = { raw: await capture(own), field: await captureField(own), runner: await captureRunner(own) };
    await own.context().close();
    return shot;
  }))));
await browser.close();
const { raw, field: fieldRaw, runner } = shots[0];
const themes = homeThemes(THEMES, shots.map((s) => s.raw));
if (raw.warn.length) console.warn("注意：", [...new Set(raw.warn)].join("；"));

// ---------- 開場畫面上的面積：決定第一個檔裡的順序 ----------
const vp = raw.vp;
const project = (x, y, z) => { const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; return [(vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w, (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w, w]; };
const clampN = (v) => Math.max(-1.05, Math.min(1.05, v));
function area(P, I) {
  let sum = 0;
  for (let k = 0; k < I.length; k += 3) {
    const [a, b, c] = [I[k], I[k + 1], I[k + 2]].map((i) => project(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]));
    if (a[2] <= 0 || b[2] <= 0 || c[2] <= 0) continue;
    const cross = (clampN(b[0]) - clampN(a[0])) * (clampN(c[1]) - clampN(a[1])) - (clampN(b[1]) - clampN(a[1])) * (clampN(c[0]) - clampN(a[0]));
    if (cross > 0) sum += cross / 2; // 只算朝鏡頭的面
  }
  return sum;
}
const mul4 = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
const indexOf = (geo) => geo.idx ?? Array.from({ length: geo.pos.length / 3 }, (_, i) => i);
const placed = (geo, m) => { const P = []; for (let i = 0; i < geo.pos.length; i += 3) P.push(...mul4(m, geo.pos[i], geo.pos[i + 1], geo.pos[i + 2])); return P; };
const meshesOf = (t, out = []) => { if (t.mesh) out.push(t.mesh); for (const c of t.children) meshesOf(c, out); return out; };

// ---------- 打包兩個檔 ----------
function pack(file) {
  const packer = createPacker({ flat: true, compress: true });
  const { push, encodeGeo, encodeBatch, batches, addBaked, finish } = packer;
  // 第二個檔是整座世界：照南北（z）每 30 單位分一區合併，捲到哪一站就只畫那附近
  for (const s of raw.statics) if (s.file === file) addBaked(raw.geos[s.g], s.m, s.cast, s.receive, s.matrix, file === "rest" ? String(Math.floor(s.matrix[14] / 30)) : "");
  const items = [];
  for (const b of batches.values()) items.push({ kind: "batch", b, score: file === "first" ? area(b.pos, b.idx) : 0 });
  for (const s of raw.staticInst) if (s.file === file) {
    const geo = raw.geos[s.g], I = indexOf(geo);
    items.push({ kind: "inst", s, score: file === "first" ? s.matrices.reduce((a, m) => a + area(placed(geo, m), I), 0) : 0 });
  }
  // 會動的：開場看得到（火車、開場那道瀑布的反光）放第一個檔，其餘放第二個
  for (const n of raw.nodes) {
    const score = meshesOf(n.tree).reduce((a, m) => a + area(placed(raw.geos[m.g], m.wm), indexOf(raw.geos[m.g])), 0);
    if ((score > 0) === (file === "first")) items.push({ kind: "node", n, score: file === "first" ? score : 0 });
  }
  items.sort((a, b) => b.score - a.score);

  const out = [];
  const encodeTree = (t) => ({
    name: t.name, p: t.p, r: t.r, s: t.s, v: t.v,
    ...(t.mesh ? {
      mesh: {
        geo: encodeGeo(raw.geos[t.mesh.g]), m: t.mesh.m, cast: t.mesh.cast, receive: t.mesh.receive, ...(t.mesh.order ? { order: t.mesh.order } : {}),
        ...(t.mesh.count ? { count: t.mesh.count, inst: push(Float32Array.from(t.mesh.inst)), colors: t.mesh.colors ? push(Float32Array.from(t.mesh.colors)) : null } : {}),
      },
    } : {}),
    children: t.children.map(encodeTree),
  });
  for (const it of items) {
    if (it.kind === "batch") out.push({ t: "d", m: it.b.m, cast: it.b.cast, receive: it.b.receive, geo: encodeBatch(it.b), end: packer.offset });
    else if (it.kind === "inst") {
      const s = it.s, geo = encodeGeo(raw.geos[s.g]);
      const inst = push(Float32Array.from(s.matrices.flat())), colors = s.colors ? push(Float32Array.from(s.colors)) : null;
      out.push({ t: "d", m: s.m, cast: s.cast, receive: s.receive, geo, count: s.matrices.length, inst, colors, ...(s.order ? { order: s.order } : {}), end: packer.offset });
    } else out.push({ t: "n", role: it.n.role, i: it.n.i, ...(it.n.extra ? { extra: it.n.extra } : {}), parent: it.n.parent, tree: encodeTree(it.n.tree), end: packer.offset });
  }
  // 人與羊放在第一個檔的最後：開場看得到幾個人，但開場的地形、城堡先畫
  let folk;
  if (file === "first") {
    const F = raw.folk;
    folk = { parent: F.parent, joints: F.joints, actors: F.actors, sets: F.sets.map((x) => ({ geo: encodeGeo(raw.geos[x.g]), m: x.m, cast: x.cast, colors: push(Float32Array.from(x.colors)), joints: x.joints })) };
    folk.end = packer.offset;
  }
  // 貼圖（webp）放第二個檔：開場用不到；用到貼圖的格子、棋子都在第二個檔
  const textures = file === "rest" ? raw.textures.map((t) => { const bytes = Buffer.from(t.url.split(",")[1], "base64"); return { at: push(new Uint8Array(bytes)), length: bytes.length, flipY: t.flipY }; }) : [];
  const flock = file === "rest" ? { ...raw.flock, geo: encodeGeo(raw.geos[raw.flock.g]) } : null;
  const common = { version: 3, mats: raw.mats, items: out, ...(folk ? { folk } : {}), ...(file === "rest" ? { textures, toys: raw.toys, flock } : {}) };
  // 鐵軌曲線表放在第一個檔的最後：火車要它，但開場的畫面不用等它
  const header = file === "first"
    ? { ...common, themes, sideRight: raw.sideRight, shadowColor: raw.shadowColor, light: raw.light, lights: raw.lights, camera: raw.camera, open: { wide, narrow }, track: raw.track, consts: raw.consts, line: { step: raw.line.step, n: raw.line.n, at: push(Float32Array.from(raw.line.data)), end: packer.offset } }
    : common;
  const result = finish(header);
  const tris = out.reduce((a, d) => a + (d.geo ? (d.geo.i / 3) * (d.count ?? 1) : 0), 0);
  console.log(`home-${file}.bin 傳輸 ${Math.round(result.packed.length / 1024)} KB（解開 ${Math.round(result.raw / 1024)} KB；JSON ${Math.round(result.json / 1024)} KB）：${out.filter((d) => d.t === "d").length} 批 ${tris} 三角形、${out.filter((d) => d.t === "n").length} 個會動的`);
  return result;
}

const first = pack("first"), rest = pack("rest");

// ---------- 城堡與砲台：城堡戰的場景檔格式（components/cannon-lite/scene.ts 讀），外加首頁的人偶 ----------
const fieldPacker = createPacker();
const fieldHeader = packField(fieldRaw, fieldPacker);
fieldHeader.themes = fieldThemes(THEMES, shots.map((s) => s.field), shots.map((s) => s.runner));
const white = [1, 1, 1];
fieldHeader.runner = {
  geos: runner.map((g) => fieldPacker.encode(fieldPacker.weld(g.pos, g.nor, g.idx, false, g.col))),
  // folk.js 的 flatMat：全白、乘頂點色、不吃影子
  mat: { k: "toon", top: white, left: white, right: white, brick: 0, ao: 0, aoBase: 0, crack: 0, shade: 0, tint: 1, pane: [0, 0, 0], hole: [0.07, 0.03, 0.02], depth: 0 },
};
const field = fieldPacker.finish(fieldHeader);
writeFileSync("public/launcher/home-field.bin", field.packed);
console.log(`home-field.bin 傳輸 ${Math.round(field.packed.length / 1024)} KB（解開 ${Math.round(field.raw / 1024)} KB）：城堡 ${fieldHeader.teams.length} 座、形狀 ${Object.keys(fieldHeader.shapes).length} 種`);
mkdirSync("public/launcher", { recursive: true });
writeFileSync("public/launcher/home-first.bin", first.packed);
writeFileSync("public/launcher/home-rest.bin", rest.packed);
const hash = (b) => createHash("md5").update(b).digest("hex").slice(0, 8);
mkdirSync("components/home-lite/generated", { recursive: true });
writeFileSync(
  "components/home-lite/generated/scene.ts",
  `// scripts/launcher/export-home.mjs 產生，不要手改\nexport const HOME_SCENE = "/launcher/home-first.bin?v=${hash(first.packed)}";\n/** 解開後的大小：worker 先開好這麼大的空間，邊收邊填 */\nexport const HOME_SCENE_SIZE = ${first.raw};\nexport const HOME_REST = "/launcher/home-rest.bin?v=${hash(rest.packed)}";\nexport const HOME_REST_SIZE = ${rest.raw};\nexport const HOME_FIELD = "/launcher/home-field.bin?v=${hash(field.packed)}";\n${raw.folk.actors.some((a) => a.kind) ? "export const HAS_ANIMALS = true;\n" : ""}`,
);
console.log(`略過（自己的引擎還不會畫）：${JSON.stringify(raw.skipped)}`);
