// 打怪闖關的 3D 場景：比賽是兩座長條浮島（紅左藍右），合作是一座；怪物排在石板路上，騎士站在當前那隻前面。
// 只播放邏輯已經決定的事：set 給每隊打倒幾隻、當前那隻剩幾滴血，hit／miss 是某一隊剛答對或答錯。
import * as THREE from "three";
import { createToon } from "@/components/cannon/toon";
import { clamp, kit, mix, smooth } from "@/components/home/islands/models";
import { monsterHp } from "@/lib/quest/game";
import { cyclops, knight, LANE_WIDTH, lane, orc, REACH, slime, spotOf } from "./models";

const V3 = THREE.Vector3, DEG = Math.PI / 180, FOV = 24, HALF_FOV = Math.tan((FOV / 2) * DEG);
const SIDES = /** @type {const} */ (["red", "blue"]);
const TEAM = {
  red: { main: "#e2583a", light: "#f07a52", dark: "#b8432b", soil: ["#8a3b2f", "#b04c3a", "#5f251e"] },
  blue: { main: "#3f78c9", light: "#5d93dd", dark: "#2d5a9e", soil: ["#2a3f6e", "#3d5a96", "#1c2a4c"] },
};
/** 打中後多久怪物飛走、飛多久、騎士走到下一隻要多久 */
const HIT_MS = 280, FLY_MS = 900, WALK_MS = 1300;
/** 比賽兩座島的中心離畫面中線多遠 */
const GAP = 8.6;
/** 設定頁巡禮：每秒繞幾度 */
const TOUR_DEG = 5;
const EDGES = /** @type {const} */ (["top", "right", "bottom", "left"]);

/** 拋物線跳一下：0 → 1 → 0 */
const arc = (k) => Math.sin(clamp(k) * Math.PI);

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reducedMotion: boolean, onLost: () => void }} options
 */
export function createQuestEngine(canvas, { reducedMotion: still, onLost }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  // 方向光只拿來投影子，明暗由三色平塗決定
  const sun = new THREE.DirectionalLight("#ffffff", 1); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  const toon = createToon(); toon.sideRight.value.set(0.92, 0, -0.39);
  const K = kit(toon);

  let world = null, layoutKey = "";
  /** @type {Record<"red"|"blue", { index: number, hp: number }>} */
  let fight = { red: { index: 0, hp: 0 }, blue: { index: 0, hp: 0 } };
  let view = "tour", width = 0, height = 0, free = { top: 0, right: 0, bottom: 0, left: 0 };
  let tourAz = -28;
  const tags = new Map();
  /** 正在播的動作：{ at, ms, run(k) }，k 從 0 到 1 */
  let acts = [];

  function clear() {
    if (!world) return;
    scene.remove(world.root);
    world.root.traverse((o) => o.geometry?.dispose());
    world = null;
  }

  /** 照模式與怪物數重蓋整個場景；同樣的設定不重蓋 */
  function build(mode, monsters) {
    const key = `${mode}:${monsters}`;
    if (key === layoutKey && world) return;
    clear(); layoutKey = key; acts = [];
    const root = new THREE.Group(); scene.add(root);
    const versus = mode === "versus";
    const lanes = versus
      ? SIDES.map((side, i) => lane(K, root, { cx: (i ? 1 : -1) * GAP, width: LANE_WIDTH.versus, monsters, seed: i, soil: TEAM[side].soil }))
      : [lane(K, root, { cx: 0, width: LANE_WIDTH.coop, monsters, seed: 3 })];
    const moving = lanes.flatMap((l) => l.flames);
    // 每條路一排怪物：一滴血是果凍、兩滴是獨眼怪、三滴是大獸人，越後面越大隻
    const rows = lanes.map((l) => l.steps.map((p, i) => {
      const hp = monsterHp(i, monsters), m = [slime, cyclops, orc][hp - 1](K);
      const size = [0.9, 1, 1.12][hp - 1] * (i === monsters - 1 ? 1.12 : 1);
      m.g.position.copy(p); m.g.scale.setScalar(size); m.size = size; m.home = p.clone(); root.add(m.g); moving.push(m.g);
      return m;
    }));
    const heroes = {};
    SIDES.forEach((side, i) => {
      const h = knight(K, TEAM[side]); root.add(h.g); moving.push(h.g);
      // 騎士站在怪物斜前方、路的外側，鏡頭才看得到怪物；合作兩位一左一右
      h.lane = versus ? i : 0; h.offset = (i ? 1 : -1) * (versus ? 1.25 : 1.6);
      heroes[side] = h;
    });
    K.bake(root, moving);
    const back = Math.min(...lanes.map((l) => l.back)), front = Math.max(...lanes.map((l) => l.front));
    world = { root, lanes, rows, heroes, versus, monsters, back, front, span: versus ? GAP * 2 + LANE_WIDTH.versus : LANE_WIDTH.coop };
    // 影子只算島的範圍才夠細
    const half = Math.max(world.span, front - back) / 2 + 4, mid = (front + back) / 2;
    sun.target.position.set(0, 0, mid); sun.position.set(-18, 40, mid + 26);
    Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 160 }); sun.shadow.camera.updateProjectionMatrix();
    place(performance.now());
  }

  const rowOf = (side) => world.rows[world.versus ? SIDES.indexOf(side) : 0];
  const foeOf = (side) => (world.versus || side === "red" ? fight[side] : fight.red);
  /** 騎士該站的位置：當前那隻怪物前面；全部打完就站到洞口前 */
  function standOf(side, index) {
    const h = world.heroes[side], l = world.lanes[h.lane], i = Math.min(index, world.monsters - 1);
    const p = spotOf(i).add(new V3(l.isle.position.x + h.offset, 0, index >= world.monsters ? -2 : REACH));
    return index === 0 && view === "tour" ? l.start.clone().setX(l.start.x + h.offset) : p;
  }

  /** 不播動畫時每個人該在的位置：打倒的收起來，騎士站好 */
  function place() {
    if (!world) return;
    for (const side of world.versus ? SIDES : ["red"]) {
      const { index } = foeOf(side);
      rowOf(side).forEach((m, i) => { m.g.visible = i >= index; m.g.position.copy(m.home); m.g.rotation.set(0, 0, 0); m.g.scale.setScalar(m.size); });
    }
    for (const side of SIDES) { const h = world.heroes[side]; h.g.position.copy(standOf(side, foeOf(side).index)); h.g.rotation.set(0, 0, 0); }
  }

  function play(ms, run, delay = 0) {
    if (still) { run(1); return; }
    acts.push({ at: performance.now() + delay, ms, run });
  }

  // ---------- 鏡頭 ----------
  // 設定頁與合作是一台相機；比賽開打後畫面左右切兩半，各一台跟著自己那一隊。
  // 切開時兩半先接著原本那一格的左右兩半（setViewOffset），再各自飛到自己的戰況，所以不會跳。
  const cams = [new THREE.PerspectiveCamera(FOV, 1, 2, 800), new THREE.PerspectiveCamera(FOV, 1, 2, 800)];
  const dirOf = (az, el, o = new V3()) => o.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  /** 要把 w×h（世界單位）放進 rw×rh 像素的框裡、整張畫面高 vh 時，相機要離多遠 */
  const fit = (w, h, rw, rh, vh) => Math.max((h * vh) / Math.max(80, rh), (w * vh) / Math.max(80, rw)) / 2 / HALF_FOV;

  function tourGoal(t, dt) {
    // 繞著島等速轉；看的點沿著路前後走、遠近慢慢變，近的時候看得到怪物的臉；減少動態時停在斜前方的全景
    if (!still) tourAz += dt * TOUR_DEG;
    const fw = width - free.left - free.right, fh = height - free.top - free.bottom;
    const mid = (world.front + world.back) / 2, len = world.front - world.back;
    const az = tourAz * DEG, el = (still ? 30 : 28 + 8 * Math.sin(t * 0.11)) * DEG;
    const sx = Math.abs(Math.cos(az)), sz = Math.abs(Math.sin(az));
    const near = still ? 1 : 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(t * 0.13));
    const f = new V3(0, 1.4, mid + (still ? 0 : (1 - near) * len * 0.4 * Math.sin(t * 0.07)));
    const d = fit((sx * world.span + sz * len) * near, ((sz * world.span + sx * len) * Math.sin(el) + 7) * near, fw, fh, height);
    return { f, az, el, d, ox: (free.right - free.left) / 2 / width, oy: (free.bottom - free.top) / 2 / height };
  }

  /** 一隊的戰況：騎士＋當前那隻怪物；比賽兩邊從各自外側斜斜看進來，看法不一樣 */
  function fightGoal(side, t, rw) {
    const { index } = foeOf(side), l = world.lanes[world.versus ? SIDES.indexOf(side) : 0];
    const p = spotOf(Math.min(index, world.monsters - 1)).add(new V3(l.isle.position.x, 1.5, REACH * 0.4 - 0.5));
    const tilt = world.versus ? (side === "red" ? -9 : 9) : 0;
    const el = 17 * DEG, fh = height - free.top - free.bottom;
    return { f: p, az: (tilt + (still ? 0 : Math.sin(t * 0.2 + (side === "red" ? 0 : 2)) * 2.5)) * DEG, el, d: fit(world.versus ? 7.6 : 9, 6, rw, fh, height), ox: 0, oy: (free.bottom - free.top) / 2 / height };
  }

  const chase = (pose, to, k) => (!pose || still ? to : { f: pose.f.lerp(to.f, k), az: mix(pose.az, to.az, k), el: mix(pose.el, to.el, k), d: Math.exp(mix(Math.log(pose.d), Math.log(to.d), k)), ox: mix(pose.ox, to.ox, k), oy: mix(pose.oy, to.oy, k) });
  let poses = [null, null], split = 0;
  function aim(t, dt) {
    const halves = world.versus && view === "game";
    // 往目標追：遠的時候快、近了慢下來，沒有一格跳過去
    const k = 1 - Math.exp(-dt * (view === "tour" ? 6 : 2.4));
    if (!halves) {
      poses[0] = chase(poses[0], view === "tour" ? tourGoal(t, dt) : fightGoal("red", t, width), k);
      poses[1] = null;
    } else {
      // 剛切開：右半先拿左邊那台的位置當起點
      if (!poses[1] && poses[0]) poses[1] = { ...poses[0], f: poses[0].f.clone() };
      SIDES.forEach((side, i) => { poses[i] = chase(poses[i], fightGoal(side, t, width / 2), k); });
    }
    split = still ? (halves ? 1 : 0) : clamp(split + (halves ? dt : -dt) / 1.1);
  }

  /** 第 i 台相機照它的位置擺好；e 是切開到幾成 */
  function frameCam(i, e) {
    const c = cams[i], p = poses[i] ?? poses[0];
    dirOf(p.az, p.el, c.position).multiplyScalar(p.d).add(p.f); c.lookAt(p.f);
    if (!poses[1] || e === 0) {
      c.aspect = width / height; c.setViewOffset(width, height, p.ox * width, p.oy * height, width, height);
    } else {
      // e = 0 時是整張畫面的左右兩半，e = 1 時是各自一台
      const full = mix(width, width / 2, e);
      c.aspect = full / height; c.setViewOffset(full, height, mix(i * (width / 2), 0, e) + p.ox * full, p.oy * height, width / 2, height);
    }
    c.updateMatrixWorld();
    return c;
  }

  // ---------- 血條名牌：跟著當前怪物的頭 ----------
  const head = new V3();
  function placeTags(two) {
    for (const [side, el] of tags) {
      const row = world && rowOf(side), m = row?.[foeOf(side).index];
      if (!m || !m.g.visible || view === "tour") { el.style.opacity = "0"; continue; }
      const i = two && side === "blue" ? 1 : 0, c = two ? cams[i] : cams[0], w = two ? width / 2 : width;
      head.set(0, m.head + 0.5, 0).multiplyScalar(m.size).add(m.g.position).project(c);
      el.style.opacity = "1";
      el.style.transform = `translate(-50%,-100%) translate(${i * w + ((head.x + 1) * w) / 2}px,${((1 - head.y) * height) / 2}px)`;
    }
  }

  // ---------- 待機：史萊姆一縮一彈、其他左右晃、騎士呼吸、火焰晃 ----------
  function idle(t) {
    for (const row of world.rows) row.forEach((m, i) => {
      const w = t * (m.kind === "slime" ? 2.6 : 1.6) + i * 1.7;
      if (m.kind === "slime") m.body.scale.set(1 + 0.04 * Math.sin(w), 1 - 0.05 * Math.sin(w), 1 + 0.04 * Math.sin(w));
      else { m.body.rotation.z = 0.05 * Math.sin(w); m.body.position.y = 0.04 * Math.abs(Math.sin(w)); }
    });
    for (const side of SIDES) { const h = world.heroes[side]; h.body.position.y = 0.03 * Math.sin(t * 2.2 + (side === "red" ? 0 : 1.3)); }
    world.lanes.forEach((l) => l.flames.forEach((f, i) => { const s = 1 + 0.12 * Math.sin(t * 9 + i * 2.1); f.scale.set(1 / s, s, 1 / s); f.rotation.z = 0.08 * Math.sin(t * 6 + i); }));
  }

  function render(now, dt) {
    if (!world) return;
    const t = now / 1000;
    if (!still) idle(t);
    acts = acts.filter((a) => {
      const k = clamp((now - a.at) / a.ms);
      if (now < a.at) return true;
      a.run(k);
      return k < 1;
    });
    aim(t, dt);
    const two = !!poses[1], e = smooth(split);
    if (!two) {
      renderer.setScissorTest(false); renderer.setViewport(0, 0, width, height);
      renderer.render(scene, frameCam(0, 0));
    } else {
      renderer.setScissorTest(true);
      for (const i of [0, 1]) {
        renderer.setViewport(i * width / 2, 0, width / 2, height); renderer.setScissor(i * width / 2, 0, width / 2, height);
        renderer.render(scene, frameCam(i, e));
      }
    }
    placeTags(two);
  }

  let last = performance.now(), raf = 0, dead = false;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    if (width > 1 && height > 1) render(now, dt);
  }
  raf = requestAnimationFrame(frame);
  const lost = (e) => { e.preventDefault(); if (!dead) onLost(); };
  canvas.addEventListener("webglcontextlost", lost);

  return {
    /** insets 是畫布四邊被頂列、設定卡、題目框蓋住多少 */
    resize(w, h, insets) {
      const sized = w !== width || h !== height;
      width = w; height = h; if (EDGES.some((e) => insets[e] !== free[e])) free = { ...insets };
      if (w < 2 || h < 2) return;
      if (sized) { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75)); renderer.setSize(w, h, false); render(performance.now(), 0); }
    },
    layout(mode, monsters) { build(mode, monsters); },
    /** tour：設定頁巡禮；game：跟著兩隊的戰況 */
    show(next) {
      if (next === view) return;
      view = next;
      if (world) for (const side of SIDES) {
        const h = world.heroes[side], from = h.g.position.clone(), to = standOf(side, foeOf(side).index);
        play(WALK_MS, (k) => { h.g.position.lerpVectors(from, to, smooth(k)); h.body.position.y = 0.25 * Math.abs(Math.sin(k * Math.PI * 4)) * (1 - k); });
      }
    },
    /** 每隊打倒幾隻、當前那隻剩幾滴血；打倒數變多就播飛走與騎士往前走，變少（重開）直接擺回去 */
    set(next) {
      const before = fight; fight = { red: { ...next.red }, blue: { ...next.blue } };
      if (!world) return;
      for (const side of world.versus ? SIDES : ["red"]) {
        const from = before[side].index, to = fight[side].index;
        if (to < from) { acts = []; place(); return; }
        for (let i = from; i < to; i++) defeat(side, i);
      }
    },
    hit(side) {
      if (!world) return;
      const h = world.heroes[side], m = rowOf(side)[Math.min(foeOf(side).index, world.monsters - 1)];
      // 騎士往前一撲、劍往下砍；怪物被打得一縮往後仰
      const base = h.g.position.clone();
      play(420, (k) => { const s = arc(k); h.g.position.z = base.z - s * 1.1; h.arm.rotation.x = -0.35 - Math.sin(clamp(k * 1.6) * Math.PI) * 1.6; if (k === 1) h.g.position.copy(base); });
      if (m) play(380, (k) => { const s = arc(k); m.body.rotation.x = -s * 0.35; m.body.scale.set(1 + s * 0.12, 1 - s * 0.18, 1 + s * 0.12); if (k === 1) { m.body.rotation.x = 0; m.body.scale.setScalar(1); } }, 120);
    },
    miss(side) {
      if (!world) return;
      const h = world.heroes[side], m = rowOf(side)[Math.min(foeOf(side).index, world.monsters - 1)];
      if (!m) return;
      // 怪物朝答錯那一隊的騎士撲過去，騎士被撞得往後退、晃兩下
      const home = m.g.position.clone(), toward = h.g.position.clone().sub(home).setY(0).multiplyScalar(0.55);
      play(520, (k) => { const s = arc(k); m.g.position.copy(home).addScaledVector(toward, s); m.g.position.y = s * 0.9; if (k === 1) m.g.position.copy(home); });
      const base = h.g.position.clone();
      play(700, (k) => { const s = arc(clamp(k * 1.4)); h.g.position.z = base.z + s * 0.8; h.g.rotation.z = Math.sin(k * Math.PI * 3) * 0.25 * (1 - k); if (k === 1) { h.g.position.copy(base); h.g.rotation.z = 0; } }, 220);
    },
    /** 血條名牌跟著當前怪物的頭 */
    tag(side, el) {
      if (el) { el.style.position = "absolute"; el.style.left = el.style.top = "0"; tags.set(side, el); } else tags.delete(side);
    },
    dispose() {
      dead = true; cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", lost);
      clear();
      // 不強制收掉 context：開發模式掛兩次會拿同一張畫布再建一次
      renderer.dispose();
    },
  };

  /** 第 i 隻被打倒：先被打飛、翻著掉出島外，再換騎士走到下一隻前面 */
  function defeat(side, i) {
    const m = rowOf(side)[i];
    if (!m) return;
    const home = m.home.clone(), dir = world.versus ? (side === "red" ? -1 : 1) : (i % 2 ? 1 : -1);
    play(FLY_MS, (k) => {
      m.g.visible = k < 1;
      m.g.position.set(home.x + dir * k * 9, home.y + 5 * Math.sin(Math.min(k, 0.55) / 0.55 * Math.PI / 2) - Math.max(0, k - 0.55) ** 2 * 60, home.z - k * 4);
      m.g.rotation.set(-k * 5, 0, dir * k * 7);
    }, HIT_MS);
    const heroes = world.versus ? [side] : SIDES;
    for (const s of heroes) {
      const h = world.heroes[s], from = standOf(s, i), to = standOf(s, i + 1);
      play(WALK_MS, (k) => { h.g.position.lerpVectors(from, to, smooth(k)); h.body.position.y = 0.22 * Math.abs(Math.sin(k * Math.PI * 5)) * (1 - k * 0.3); }, HIT_MS + FLY_MS * 0.5);
    }
  }
}

