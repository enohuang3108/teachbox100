#!/usr/bin/env node
/**
 * 產生鋪軌大作戰題目框右上角的樹與石頭（public/images/rail-rush/*.webp）。
 * 造型、顏色、燈光抄自 components/rail-rush/engine.ts 的圓樹與疊層岩；那邊改了就跟著改並重跑。
 *
 *   node scripts/rail-stills.mjs
 */
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const OUT = "public/images/rail-rush";
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route("http://stills.test/**", (route) => {
    const file = new URL(route.request().url()).pathname;
    return file === "/"
      ? route.fulfill({ contentType: "text/html", body: "<!doctype html>" })
      : route.fulfill({ contentType: "text/javascript", body: readFileSync(`node_modules/three/build${file}`) });
  });
  await page.goto("http://stills.test/");
  const stills = await page.evaluate(async () => {
    const THREE = await import("/three.module.js");
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(1280, 1280);
    renderer.shadowMap.enabled = true;
    const shoot = (build) => {
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight("#ffffff", "#9a96c8", 1.9));
      const sun = new THREE.DirectionalLight("#fff4df", 1.5);
      sun.position.set(-4.5, 9, 3.5);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.normalBias = 0.02;
      Object.assign(sun.shadow.camera, { left: -1.5, right: 1.5, top: 1.5, bottom: -1.5 });
      scene.add(sun);
      const add = (geo, color, x, y, z, turn = 0) => {
        const o = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, flatShading: true }));
        o.position.set(x, y, z);
        o.rotation.y = turn;
        o.castShadow = o.receiveShadow = true;
        scene.add(o);
      };
      build(add);
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
      camera.position.set(-4, 6, 9);
      camera.lookAt(0, 0.5, 0);
      renderer.render(scene, camera);
      // 裁到剩下物體本身，縮成 320px 高
      const source = Object.assign(document.createElement("canvas"), { width: 1280, height: 1280 });
      const ctx = source.getContext("2d");
      ctx.drawImage(renderer.domElement, 0, 0);
      const { data } = ctx.getImageData(0, 0, 1280, 1280);
      let [l, t, r, b] = [1280, 1280, 0, 0];
      for (let i = 3; i < data.length; i += 4) {
        if (!data[i]) continue;
        const x = (i >> 2) % 1280, y = Math.floor((i >> 2) / 1280);
        [l, t, r, b] = [Math.min(l, x), Math.min(t, y), Math.max(r, x + 1), Math.max(b, y + 1)];
      }
      const out = Object.assign(document.createElement("canvas"), { height: 320, width: Math.round((320 * (r - l)) / (b - t)) });
      const small = out.getContext("2d");
      small.imageSmoothingQuality = "high";
      small.drawImage(source, l, t, r - l, b - t, 0, 0, out.width, out.height);
      return { width: out.width, url: out.toDataURL("image/webp", 0.9) };
    };
    const slab = (add, n, radius, x, z, y, depth, color, turn) => {
      const points = Array.from({ length: n }, (_, i) => {
        const a = turn + ((i + (i % 3) * 0.2) / n) * 6.28, r = radius * (0.86 + (i % 2) * 0.2);
        return new THREE.Vector2(x + Math.cos(a) * r, -z + Math.sin(a) * r);
      });
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
        depth, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 1,
      });
      add(geo.rotateX(-Math.PI / 2), color, 0, y, 0);
    };
    return {
      tree: shoot((add) => {
        add(new THREE.CylinderGeometry(0.1, 0.13, 0.5, 6), "#9b6f4c", 0, 0.25, 0);
        add(new THREE.IcosahedronGeometry(0.42, 0), "#62b56c", 0, 0.78, 0, 0.5);
        add(new THREE.IcosahedronGeometry(0.26, 0), "#7cc67a", 0.16, 1.05, 0.05, 1.2);
      }),
      rock: shoot((add) => {
        slab(add, 7, 0.5, 0, 0, 0.07, 0.28, "#b9b1d4", 0.3);
        slab(add, 6, 0.33, 0.08, -0.04, 0.43, 0.2, "#d3cde9", 0.9);
        slab(add, 5, 0.18, 0.13, -0.06, 0.7, 0.14, "#b9b1d4", 0.2);
      }),
    };
  });
  for (const [name, { width, url }] of Object.entries(stills)) {
    const file = Buffer.from(url.split(",")[1], "base64");
    writeFileSync(`${OUT}/${name}.webp`, file);
    console.log(`${OUT}/${name}.webp ${width}×320 ${Math.round(file.length / 1024)} KB`);
  }
} finally {
  await browser.close();
}
