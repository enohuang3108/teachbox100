"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { createQuality } from "@/lib/three-quality";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { createThrow, diceCamera, FRAME_MS, HEADROOM, nextThrow, type DiceMotion, type DicePose } from "@/lib/monopoly/dice-throw";

// 骰子最後躺著的樣子與上一次的丟法，下一次從這裡拋起來
let rest: DicePose[] | undefined, kind = 0;
// 模組層快取：設定頁的 preloadMonopoly 先呼叫，第一次擲骰就不用再抓與解析
let assets: Promise<[THREE.Group, DiceMotion]> | undefined;
export function loadAssets() {
  return assets ??= Promise.all([
    new GLTFLoader().loadAsync("/3d_model/monopoly-die.glb").then(g => g.scene),
    fetch("/3d_model/monopoly-dice-throws.json").then(r => {
      if (!r.ok) throw new Error("Dice motion unavailable");
      return r.json() as Promise<DiceMotion>;
    }),
  ]).catch(error => { assets = undefined; throw error; });
}

// still：直接擺在落地姿勢、不播翻滾，給還沒擲過時的待機畫面用
export default function DiceScene({ values, onLand, onComplete, still = false }: { values: number[]; onLand?: () => void; onComplete?: () => void; still?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const complete = useRef(onComplete), land = useRef(onLand);
  useEffect(() => { complete.current = onComplete; land.current = onLand; }, [onComplete, onLand]);
  const [failed, setFailed] = useState(false);
  const [settled, setSettled] = useState(false);
  const key = values.join(",");

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let disposed = false;
    let frame = 0;
    let renderer: THREE.WebGLRenderer | undefined;
    let observer: ResizeObserver | undefined;
    let ground: THREE.Mesh | undefined;
    let finished = false, landed = still;
    const touch = () => { if (!landed && !disposed) { landed = true; land.current?.(); } };
    const finish = () => {
      if (finished || disposed) return;
      finished = true; touch(); setSettled(true); complete.current?.();
    };
    setFailed(false); setSettled(false);
    loadAssets().then(([model, motion]) => {
      if (disposed) return;
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.setClearColor(0, 0);
      container.appendChild(renderer.domElement);
      const scene = new THREE.Scene();
      const camera = new THREE.OrthographicCamera(-5, 5, 3, -3, .1, 100);
      camera.position.set(0, 13, 10); camera.lookAt(0, 1.3, 0);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x74664f, 3));
      const light = new THREE.DirectionalLight(0xfff2dc, 4);
      light.position.set(-3, 10, 5); light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      // 只播一秒，不看掉格；記憶體小的裝置一開始就限畫布像素（lib/three-quality.ts）
      const quality = createQuality(renderer, { cap: 2, lights: [light] });
      quality.dispose();
      Object.assign(light.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 });
      light.shadow.normalBias = .025; scene.add(light);
      ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.ShadowMaterial({ opacity: .22 }));
      ground.rotation.x = -Math.PI / 2; ground.position.y = -.008; ground.receiveShadow = true; scene.add(ground);
      const faces = key.split(",").map(Number);
      kind = still ? 0 : nextThrow(motion, faces.length, kind);
      const toss = createThrow(motion, kind, faces, rest);
      const dice = faces.map(() => {
        const mesh = model.clone(true);
        mesh.traverse(object => { if (object instanceof THREE.Mesh) object.castShadow = true; });
        const pivot = new THREE.Group(); pivot.add(mesh); scene.add(pivot);
        return pivot;
      });
      const resize = () => {
        if (!renderer) return;
        const width = container.clientWidth, height = container.clientHeight;
        quality.size(width, height);
        Object.assign(renderer.domElement.style, { width: `${width}px`, height: `${height}px` });
        Object.assign(camera, diceCamera(width, height, faces.length > 1));
        camera.updateProjectionMatrix(); renderer.render(scene, camera);
      };
      observer = new ResizeObserver(resize); observer.observe(container); resize();
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let before = performance.now(), ms = reduced || still ? toss.ms : 0;
      const animate = (now: number) => {
        if (disposed || !renderer) return;
        ms += Math.min(FRAME_MS, Math.max(0, now - before)); before = now;
        rest = toss.at(ms);
        rest.forEach(({ p, q, scale }, i) => { dice[i].position.set(...p); dice[i].quaternion.set(...q); dice[i].scale.setScalar(scale); });
        if (ms >= toss.hit) touch();
        renderer.render(scene, camera);
        if (ms >= toss.ms) finish();
        else frame = requestAnimationFrame(animate);
      };
      frame = requestAnimationFrame(animate);
    }).catch(() => { if (!disposed) { setFailed(true); finish(); } });
    return () => {
      disposed = true; cancelAnimationFrame(frame); observer?.disconnect();
      renderer?.dispose(); renderer?.forceContextLoss(); renderer?.domElement.remove();
      ground?.geometry.dispose();
      if (ground?.material instanceof THREE.Material) ground.material.dispose();
    };
  }, [key, still]);

  return <div className="relative h-64 w-full" role="img" aria-label={settled ? `擲出 ${values.join("、")} 點` : "骰子拋起、落地翻滾中"}>
    <div ref={host} className="pointer-events-none absolute inset-x-0 bottom-0 z-(--z-base)" style={{ height: `${HEADROOM * 100}%` }} aria-hidden="true" />
    {failed && <div className="absolute inset-0 flex items-center justify-center gap-5 text-5xl" aria-hidden="true">{values.map((v, i) => <span key={i}>{["⚀", "⚁", "⚂", "⚃", "⚄", "⚅"][v - 1]}</span>)}</div>}
  </div>;
}
