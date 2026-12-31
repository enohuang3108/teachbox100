// 把一番賞的 3D 票券四種顏色各拍一張，疊成 public/images/ichiban/tickets.webp，貼在抽籤島的攤子上。
// 改了 components/draw/ticket.js 的顏色或燈光、或換了模型，就重跑：node scripts/ichiban-tickets.mjs
import { readFile, writeFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { chromium } from "@playwright/test";

const W = 1024, H = 426, root = new URL("..", import.meta.url);
const TYPES = { js: "text/javascript", glb: "model/gltf-binary" };
const page = `<!doctype html><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/examples/jsm/":"/node_modules/three/examples/jsm/","@/":"/"}}</script>
<script type="module">
import * as THREE from "three";
import { buildTicket, COLORWAYS, parseTicket, ticketLights } from "/components/draw/ticket.js";
const source = await parseTicket(await (await fetch("/public/3d_model/ichiban-crayon.glb")).arrayBuffer());
const gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); gl.setSize(${W * 2}, ${H * 2 * 4}); gl.autoClear = false; gl.setScissorTest(true);
const cam = new THREE.OrthographicCamera(-3.21, 3.21, 1.335, -1.335, 0.1, 20); cam.position.z = 10;
COLORWAYS.forEach((_, i) => {
  const scene = new THREE.Scene(), sun = new THREE.DirectionalLight("#ffffff", 1); sun.position.set(0, 4, 6); scene.add(ticketLights(), sun, buildTicket(source, i).group);
  gl.setViewport(0, (3 - i) * ${H * 2}, ${W * 2}, ${H * 2}); gl.setScissor(0, (3 - i) * ${H * 2}, ${W * 2}, ${H * 2}); gl.render(scene, cam);
});
const out = document.createElement("canvas"); out.width = ${W}; out.height = ${H * 4}; const c = out.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(gl.domElement, 0, 0, ${W}, ${H * 4});
window.shot = out.toDataURL("image/webp", 0.9);
</script>`;

const browser = await chromium.launch();
const tab = await browser.newPage();
tab.on("pageerror", (e) => console.error(e));
await tab.route("**/*", async (route) => {
  const path = new URL(route.request().url()).pathname;
  if (path === "/") return route.fulfill({ contentType: "text/html", body: page });
  // 專案裡的 import 不寫副檔名，那些都是 .ts
  const ts = !/\.\w+$/.test(path);
  const body = await readFile(new URL("." + path + (ts ? ".ts" : ""), root)).catch(() => null);
  if (!body) return route.fulfill({ status: 404 });
  return route.fulfill({ contentType: TYPES[ts ? "js" : path.split(".").pop()] ?? "text/plain", body: ts ? stripTypeScriptTypes(body.toString()) : body });
});
await tab.goto("http://ichiban.test/");
const data = await (await tab.waitForFunction(() => window.shot, null, { timeout: 60_000 })).jsonValue();
await writeFile(new URL("public/images/ichiban/tickets.webp", root), Buffer.from(data.split(",")[1], "base64"));
await browser.close();
