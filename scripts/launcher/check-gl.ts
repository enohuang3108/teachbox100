// check-gl.mjs 在瀏覽器裡跑的：同一個東西用 three.js 與自己的渲染器各畫一次，比像素。
// 彈珠台的玻璃管、一番賞的票直接拿 three.js 版的模型，換一種畫法跟著新引擎對。這份也是各個功能怎麼用的範例。
import * as THREE from "three";
import { createToon } from "@/components/cannon/toon";
import { ladderTubes } from "@/components/draw/ladder-tubes";
import { paintPrize, PRIZE } from "@/components/draw/faces";
import { buildTicket, parseTicket, ticketLights } from "@/components/draw/ticket";
import { kit } from "@/components/home/islands/models";
import { morphGeo, parseGlb } from "@/lib/gl/glb";
import { identity, type V3 } from "@/lib/gl/math";
import { aimAt, glassMat, physicalMat, revealMat, type StudioLights } from "@/lib/gl/materials";
import { geoOf, planeGeo } from "@/lib/gl/quantize";
import { createRenderer, type Draw, type Renderer, type TextureSlot } from "@/lib/gl/renderer";
import { linear } from "@/lib/gl/toon-color";
import { buildLadder } from "@/lib/ladder/game";
import { CANVAS_FAMILY } from "@/lib/canvas-font";

const W = 640, H = 420, BACK = "#f8ecd0";
type Row = { name: string; mean: number; over8: number; over32: number };
const rows: Row[] = [];
const lin = (c: THREE.Color): V3 => [c.r, c.g, c.b];
const draw = (d: Partial<Draw> & Pick<Draw, "geo" | "mat">): Draw => ({ model: identity(), cast: false, receive: false, ...d });
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const three = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
three.setSize(W, H, false); three.shadowMap.enabled = true; three.shadowMap.type = THREE.PCFShadowMap;
const own = document.createElement("canvas"); own.width = W; own.height = H;
const gl = own.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true })!;
const mine: Renderer = createRenderer(gl, { lazy: true }); mine.setSize(W, H);
own.style.background = BACK;

function compare(name: string, scene: THREE.Scene, cam: THREE.PerspectiveCamera, draws: Draw[]) {
  scene.background = new THREE.Color(BACK);
  cam.updateMatrixWorld(); three.render(scene, cam);
  mine.setCamera(Float32Array.from(cam.matrixWorld.elements), Float32Array.from(cam.projectionMatrix.elements));
  mine.invalidateShadow(); mine.render(draws);
  if (gl.getError()) throw new Error(`${name}：WebGL 錯誤`);
  const pair = document.createElement("canvas"); pair.width = W * 2 + 8; pair.height = H;
  const c = pair.getContext("2d")!; c.fillStyle = "red"; c.fillRect(0, 0, pair.width, H);
  c.drawImage(three.domElement, 0, 0); c.fillStyle = BACK; c.fillRect(W + 8, 0, W, H); c.drawImage(own, W + 8, 0);
  const a = c.getImageData(0, 0, W, H).data, b = c.getImageData(W + 8, 0, W, H).data;
  let sum = 0, over8 = 0, over32 = 0;
  for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); sum += d; if (d > 8) over8++; if (d > 32) over32++; }
  const n = W * H, label = document.createElement("p"); label.textContent = name; document.body.append(label, pair);
  rows.push({ name, mean: sum / n, over8: (100 * over8) / n, over32: (100 * over32) / n });
}
const camera = (at: V3, to: V3) => { const c = new THREE.PerspectiveCamera(26, W / H, 0.5, 200); c.position.set(...at); c.lookAt(...to); return c; };

// (a) 只寫深度 (b) 整個形狀換掉 (h) 玻璃 (i) 半透明照 order：同一條 Draw 先畫 2 人再換成 6 人的管子
{
  const root = new THREE.Group(), ladder = ladderTubes(kit(createToon()), root, () => {}), scene = new THREE.Scene(); scene.add(root);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), new THREE.MeshBasicMaterial({ color: "#8fbfe0" })); wall.position.z = -1; scene.add(wall);
  const geo = geoOf({ pos: [0, 0, 0, 1, 0, 0, 0, 1, 0], nor: [0, 0, 1, 0, 0, 1, 0, 0, 1], idx: new Uint32Array([0, 1, 2]) });
  const back = draw({ geo: planeGeo(40, 30), mat: { k: "basic", color: linear("#8fbfe0") } }); back.model[14] = -1;
  const veil = draw({ geo, mat: { k: "basic", color: [1, 1, 1], transparent: true, depthOnly: true }, order: 1 }), glass = draw({ geo, mat: glassMat(), order: 2 });
  for (const people of [2, 6]) {
    ladder.play({ ladder: buildLadder(people, seeded(41 + people)), labels: [], loaded: 0, started: [], done: [], focus: null }, W / H, 0, true);
    const tubes: THREE.Mesh[] = []; root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mat = m.material as THREE.Material; m.visible = mat.colorWrite === false || (mat.type === "ShaderMaterial" && !(mat as THREE.ShaderMaterial).uniforms.uTop); if (m.visible) tubes.push(m); });
    if (tubes.length !== 2) throw new Error("找不到玻璃管");
    const { position, normal } = tubes[0].geometry.attributes;
    geoOf({ pos: position.array, nor: normal.array, idx: tubes[0].geometry.index!.array as Uint32Array }, geo);
    scene.updateMatrixWorld(true); veil.model.set(tubes[0].matrixWorld.elements); glass.model.set(tubes[1].matrixWorld.elements);
    compare(`玻璃管 ${people} 人`, scene, camera([5, 9, 34], [0, 7, 0]), [back, glass, veil]);
  }
  const old = geo; mine.freeGeo(old);
}

// (c) 執行時的形狀只畫一段：彈珠走過的路
{
  const points = Array.from({ length: 80 }, (_, i) => [i * 0.1 - 4, Math.sin(i * 0.2)]), pos: number[] = [], idx: number[] = [];
  points.forEach(([x, y], i) => { pos.push(x, y + 0.25, 0, x, y - 0.25, 0); if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1); });
  const scene = new THREE.Scene(), g = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(Float32Array.from(pos), 3)).setIndex(idx);
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#e2583a", side: THREE.DoubleSide })));
  const d = draw({ geo: geoOf({ pos, idx: Uint16Array.from(idx) }), mat: { k: "basic", color: linear("#e2583a"), double: true } });
  for (const [from, count] of [[0, 120], [60, 240], [200, 0]]) { g.setDrawRange(from, count); d.range = { start: from, count }; compare(`只畫一段 ${from}+${count}`, scene, camera([0, 0, 16], [0, 0, 0]), [d]); }
  // Draw 直接指到別的形狀也會重新接
  scene.clear(); scene.add(new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshBasicMaterial({ color: "#e2583a" })));
  d.geo = planeGeo(3, 2); d.range = undefined; compare("換成別的形狀", scene, camera([0, 0, 16], [0, 0, 0]), [d]);
}

// (d) 重複擺放＋貼圖＋挖空＋各自的 uv，影子照貼圖的形狀
{
  const sheet = document.createElement("canvas"); sheet.width = 256; sheet.height = 512; const c = sheet.getContext("2d")!;
  ["#cb2108", "#02569b"].forEach((color, i) => { c.fillStyle = color; c.beginPath(); c.roundRect(20, i * 256 + 40, 216, 176, 60); c.fill(); c.clearRect(100, i * 256 + 100, 56, 56); });
  const scene = new THREE.Scene(), map = new THREE.CanvasTexture(sheet); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const sun = new THREE.DirectionalLight("#ffffff", 2); sun.position.set(-4, 5, -9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = 0.05; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), new THREE.MeshLambertMaterial({ color: "#fff3dc" })); ground.position.z = 2; ground.rotation.y = Math.PI; ground.receiveShadow = true;
  scene.add(sun, sun.target, new THREE.HemisphereLight("#ffffff", "#ffffff", 1), ground);
  const slot: TextureSlot = { slot: true }; mine.setTexture(slot, sheet, 8);
  mine.setLight({ position: [-4, 5, -9], target: [0, 0, 0], camera: { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 }, size: 1024, bias: 0, normalBias: 0.05, radius: 1 });
  mine.setLights({ sky: [1, 1, 1], ground: [1, 1, 1], hemi: 1, sun: 2 });
  scene.updateMatrixWorld(true);
  const draws = [draw({ geo: planeGeo(14, 9), mat: { k: "lambert", color: linear("#fff3dc") }, model: Float32Array.from(ground.matrixWorld.elements), receive: true })];
  const paper = new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 });
  [0, 1].forEach((row) => {
    const geo = new THREE.PlaneGeometry(1.6, 1.6), uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, (1 - row + uv.getY(k)) / 2);
    const im = new THREE.InstancedMesh(geo, paper, 3), m = new THREE.Matrix4(); im.castShadow = true;
    for (let i = 0; i < 3; i++) im.setMatrixAt(i, m.makeRotationZ(i * 0.3).setPosition(i * 2.4 - 2.4, row * 2.2 - 1, 0));
    scene.add(im);
    draws.push(draw({ geo: planeGeo(1.6, 1.6, (1 - row) / 2, (2 - row) / 2), mat: { k: "basic", color: [1, 1, 1], map: slot, alphaTest: 0.5 }, instances: { count: 3, matrices: Float32Array.from(im.instanceMatrix.array), colors: null }, cast: true }));
  });
  compare("挖空的貼圖，從背後打光（影子有洞）", scene, camera([5, 2, -15], [0, 0, 1]), draws);
  compare("挖空的貼圖，正面", scene, camera([0, 1, 15], [0, 0, 0]), draws.slice(1));
}

// (e) glb 的 morph target 在 CPU 混合 (f) 票的材質與跟著鏡頭轉的燈 (g) 只露出一部分的字
async function tickets() {
  const file = await fetch("/ichiban-crayon.glb").then((r) => r.arrayBuffer()), source = await parseTicket(file.slice(0)), parts = parseGlb(file);
  const kind = (source.getObjectByName("Ticket_blue_frame") as THREE.Mesh).material as THREE.MeshPhysicalMaterial; console.log(`票的材質：${kind.type}、roughness ${kind.roughness}、specularIntensity ${kind.specularIntensity}`);
  const scene = new THREE.Scene(), rig = ticketLights(), sun = new THREE.DirectionalLight("#ffffff", 1); sun.position.set(-22, 46, 34); scene.add(rig, sun, sun.target);
  const cam = camera([4, -3, 14], [0, 0, 0]); cam.updateMatrixWorld(); rig.quaternion.copy(cam.quaternion);
  const [sky, key] = rig.children as [THREE.HemisphereLight, THREE.DirectionalLight], by = (c: THREE.Color, k: number) => lin(c).map((x) => x * k) as V3;
  const lights: StudioLights = { uUp: [0, 0, 1], uSky: by(sky.color, sky.intensity), uGround: by(sky.groundColor, sky.intensity), uKeyDir: [0, 0, 1], uKey: by(key.color, key.intensity), uSunDir: [-22, 46, 34], uSun: [1, 1, 1] };
  aimAt(lights.uUp, cam.matrixWorld.elements, [0, 0, 1]); aimAt(lights.uKeyDir, cam.matrixWorld.elements, [-3, -8, 5]);
  const prize = { rank: "A 賞", name: "免寫一次作業" }, text = document.createElement("canvas"); [text.width, text.height] = PRIZE; paintPrize(text.getContext("2d")!, prize, CANVAS_FAMILY);
  const slot: TextureSlot = { slot: true }; mine.setTexture(slot, text, 8);
  for (const [color, k] of [[0, 0], [0, 0.03], [1, 0.37], [3, 0.72], [2, 1]]) {
    const ticket = buildTicket(source, color); scene.add(ticket.group); ticket.write(prize, () => {}); ticket.peel(k); scene.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = []; ticket.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.name !== "label") meshes.push(m); });
    const at = k * 20, low = Math.min(19, Math.floor(at) - 1), rest = at - Math.floor(at), weights = Array.from({ length: 20 }, (_, i) => (at <= 1 ? (i ? 0 : at) : i === low ? 1 - rest : i === low + 1 ? rest : 0));
    const draws = parts.map((part, i) => {
      const { geo, blend } = morphGeo(part); if (part.targets.length) blend(weights);
      const m = meshes[i].material as THREE.MeshPhysicalMaterial;
      return draw({ geo, mat: physicalMat({ color: lin(m.color), roughness: part.material.roughness, specular: part.material.specular }, lights), model: Float32Array.from(meshes[i].matrixWorld.elements), visible: !part.targets.length || k < 0.985 });
    });
    const words = revealMat(slot), label = ticket.group.getObjectByName("label")!; words.uniforms.uReveal = k;
    draws.push(draw({ geo: planeGeo(5.25, 1.58), mat: words, model: Float32Array.from(label.matrixWorld.elements), order: 2 }));
    compare(`票 ${color}，撕開 ${k}`, scene, cam, draws);
    ticket.dispose();
  }
}
void tickets().then(() => Object.assign(window, { rows }));
