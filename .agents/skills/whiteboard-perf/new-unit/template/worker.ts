// __title__自己的引擎：跑在 worker 的 OffscreenCanvas 上，形狀都在這裡用程式做，沒有場景檔。
// 規則與回合狀態留在主執行緒，這裡只負責畫。打包：node scripts/launcher/build-worker.mjs __unit__
import { identity, type V3 } from "@/lib/gl/math";
import { compose, quatFromEuler } from "@/lib/gl/obj";
import { follow, framing, orbitCamera, type Insets, type Orbit } from "@/lib/gl/orbit";
import type { Draw, Renderer, ToonMat } from "@/lib/gl/renderer";
import { boxShape, flatGeo } from "@/lib/gl/shapes";
import { toonOf } from "@/lib/gl/toon-color";
import { createTweens } from "@/lib/gl/tween";
import { createViewport } from "@/lib/gl/viewport";
import { runWorker, type BaseInit } from "@/lib/gl/worker-shell";

// ---------- 場景：同形同材質的東西用 instances 合成一次繪製，不要一個一個 Draw ----------
/** 全站的三色平塗：只給底色，頂面與右面自動算。磚紋、裂痕、門窗凹洞都關掉 */
const PLAIN: ToonMat = { k: "toon", top: [1, 1, 1], left: [1, 1, 1], right: [1, 1, 1], brick: 0, ao: 0, aoBase: 0, crack: 0, shade: 1, tint: 0, pane: [0, 0, 0], hole: [0, 0, 0], depth: 0 };
const box = (size: V3, color: string): Draw => ({
  geo: flatGeo(boxShape(...size)), mat: toonOf(color, PLAIN), model: identity(), cast: true, receive: true,
});
const ground = box([10, 0.6, 10], "#8ccf9f"), toy = box([2, 2, 2], "#ffd468");
compose(ground.model, [0, -0.3, 0], quatFromEuler([0, 0, 0]), [1, 1, 1]);
const place = (y: number) => compose(toy.model, [0, 1 + y, 0], quatFromEuler([0, 0.5, 0]), [1, 1, 1]);
place(0);

// ---------- 鏡頭：把 W × H（世界單位）框進沒被頂列、設定卡蓋住的那一塊 ----------
const FOV = 30, W = 14, H = 11;
let pose: Orbit | null = null, insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

const viewport = createViewport(), tweens = createTweens();
let last = 0, drawnSize = -1, settled = false;

function frame(now: number, r: Renderer) {
  if (!viewport.current) return false;
  viewport.watch(now); // 跑不動時自動降畫質，快的裝置不受影響
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
  last = now;
  const moving = tweens.step(now);
  // 沒有東西在動就不畫：白板的顯示卡弱，靜止時省下來
  if (!moving && settled && drawnSize === viewport.version) return false;
  drawnSize = viewport.version;

  const { width, height } = viewport.current, f = framing(width, height, insets, FOV);
  const goal: Orbit = { f: [0, 0.8, 0], az: 0.6, el: 0.55, d: f.fit(W, H), ox: f.ox, oy: f.oy };
  pose = follow(pose, goal, tweens.still ? 1 : 1 - Math.exp(-dt * 6));
  settled = Math.abs(pose.d - goal.d) < 0.01 && Math.abs(pose.ox - goal.ox) + Math.abs(pose.oy - goal.oy) < 0.0005;
  const cam = orbitCamera(pose, { fov: FOV, near: 1, far: 200, width, height });
  r.setCamera(cam.world, cam.proj);
  if (moving) r.invalidateShadow(); // 投影子的東西動了才重畫影子
  r.render([ground, toy]);
  shell.complete({ drawCalls: r.drawCalls.last });
}

type View = { width: number; height: number; dpr: number; insets?: Insets };
function resize(v: View) {
  if (v.insets) insets = v.insets;
  viewport.size(v);
  settled = false;
}

const shell = runWorker<BaseInit>({
  init(m) {
    viewport.start(m);
    tweens.still = m.reducedMotion;
  },
  size(canvas, m) {
    resize(m as unknown as View);
    viewport.attach(canvas, null); // 先設成真正的大小，之後再改會清空畫布
  },
  canvas(r, canvas) {
    // 三色平塗的「右面」朝哪邊、影子乘上什麼顏色
    r.setLook({ sideRight: [0.92, 0, -0.39], shadowColor: [0.64, 0.66, 0.82] });
    r.setLight({ position: [6, 12, 8], target: [0, 0, 0], camera: { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 }, size: 1024, bias: -0.0005, normalBias: 0.03, radius: 1 });
    viewport.shadow(1024);
    viewport.attach(canvas, r);
  },
  frame,
  message(data) {
    if (data.type === "resize") resize(data as unknown as View);
    else if (data.type === "hop") tweens.play(500, (k) => place(Math.sin(k * Math.PI) * 1.5));
  },
});
