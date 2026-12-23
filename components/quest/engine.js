// 同一座方島從設定巡禮接進第一人稱。遊戲規則在 lib/quest/game，這裡處理表演與鏡頭。
import * as THREE from "three";
import { createQuality } from "@/lib/three-quality";
import { createToon } from "@/components/cannon/toon";
import { kit } from "@/components/home/islands/models";
import { THEMES } from "@/components/home/islands/themes";
import { SHIELD, TIER } from "@/lib/quest/game";
import { combat } from "./combat";
import { BOSS, lineup, MONSTERS } from "./foes";
import { guardian, joint } from "./guardians";
import { chestPose, turnCore } from "./poses";
import { clamp, contactTime, dice, distanceFraction, dolly, EYE, focusPath, LEAP_MS, mix, PANORAMA_SECONDS, RISE_MS, route, SEED, smooth, stations, summit } from "./route";
import { valley } from "./valley";

const V3 = THREE.Vector3, DEG = Math.PI / 180;
const EDGES = /** @type {const} */ (["top", "right", "bottom", "left"]);
const BOSS_AT = new V3(...summit);

const COLOR = { shield: "#79ece0", core: "#ffd75e" };

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reducedMotion: boolean, onLost: () => void, onArrival: () => void, onContact: (animated: boolean) => void }} options
 */
export function createQuestEngine(canvas, { reducedMotion: still, onLost, onArrival, onContact }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(31, 1, 0.14, 320);
  // 方向光只拿來投影子，明暗由三色平塗決定
  const sun = new THREE.DirectionalLight("#ffffff", 1); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  // 效能好的裝置照 DPR；記憶體小或跑不動才降畫布像素與陰影（lib/three-quality.ts）
  const quality = createQuality(renderer, { cap: 1.75, lights: [sun], scene });
  const toon = createToon({ shade: THEMES.autumn.shade });
  toon.sideRight.value.set(0.83, 0, -0.56);
  // 近看保留首頁的三色分面，遠景稍微染成紙色，避免後排的樹冠和怪物黏在一起。
  const depth = { value: 0 };
  const material = toon.mat;
  toon.mat = (color, options) => {
    const mat = material(color, options);
    mat.uniforms.uFocus = depth;
    mat.uniforms.uFlash = { value: 0 };
    mat.fragmentShader = "uniform float uFocus, uFlash;\n" + mat.fragmentShader.replace(
      "#include <colorspace_fragment>",
      `#include <colorspace_fragment>
       float behind = distance(cameraPosition, vW) - uFocus;
       float haze = smoothstep(1., 24., behind) * (1. - smoothstep(12., 48., uFocus));
       gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .93, .78), haze * .45);
       gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.), uFlash);`,
    );
    return mat;
  };
  const style = { low: true, palette: THEMES.autumn.palette };
  const K = kit(toon, style);
  const rnd = dice(SEED);
  sun.position.set(-21, 36, 19);
  Object.assign(sun.shadow.camera, { left: -29, right: 29, top: 29, bottom: -29, near: 0.5, far: 101 });
  sun.shadow.camera.updateProjectionMatrix();
  const landscape = valley(K, scene);

  // ---------- 發光貼圖：隕石、水晶、命中閃光共用 ----------
  const glowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.35, "rgba(255,255,255,0.75)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
  })();
  const glow = (color, size, opacity = 1) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false }));
    s.scale.setScalar(size); return s;
  };
  const basic = (color) => new THREE.MeshBasicMaterial({ color });

  function makeFoe({ key, color }) {
    const station = stations[key], holder = joint(scene), model = joint(holder, 0, 0, 0, "model");
    // 每隻怪的材質共用自己的受擊亮度，避免同顏色的山壁或磨坊一起變白。
    const flash = { value: 0 };
    const local = kit({ ...toon, mat(color, options) {
      const mat = toon.mat(color, options);
      mat.uniforms.uFlash = flash;
      return mat;
    } }, style);
    const { joints, pose } = guardian(key, local, model);
    const at = new V3(...station.at), hide = new V3(...(station.hide ?? station.at));
    holder.position.copy(hide);
    return {
      key, color, flash, holder, model, joints, pose, at, hide, station, boss: key === BOSS.key,
      visible: true, phase: rnd() * 6, hitAt: -1e9, attackAt: -1e9,
    };
  }
  const foes = MONSTERS.map(makeFoe), boss = makeFoe(BOSS);
  const cast = [...foes, boss];
  const byKey = new Map(foes.map((foe) => [foe.key, foe]));
  let trip = null, elapsed = 0, arriving = false;

  let scenicTime = 0, returning = null;
  const scenicTarget = new V3();

  function show(next, approaching) {
    dirty = true;
    if (view === next && trip && !approaching && !arriving && trip.foe === foeAt(target)) return;
    const previous = view === "game" && trip && approaching && trip.foe !== foeAt(target) && target.stage > 0
      ? { pitch: cam.rotation.x, yaw: cam.rotation.y, ox: cam.view?.offsetX ?? 0, oy: cam.view?.offsetY ?? 0 }
      : null;
    // 隨時按開始都從眼前這一幀接回步道。回程時間獨立於走路，不會縮短第一段。
    returning = null;
    if (view === "ready" && next === "game" && approaching && !still && width > 1) {
      const eye = trip.path.getPoint(0);
      const distance = Math.hypot(cam.position.x - eye.x, cam.position.z - eye.y);
      returning = {
        from: cam.position.clone(), rotation: cam.quaternion.clone(), fov: cam.fov, focus: depth.value,
        ox: cam.view?.offsetX ?? 0, oy: cam.view?.offsetY ?? 0,
        duration: 1550 + distance * 33,
      };
    }
    if (next === "ready") scenicTime = 0;
    view = next;
    const foe = foeAt(target);
    trip = view !== "tour" ? { foe, ...route(foe.key, target.monsters === 3), previous } : null;
    arriving = !!trip && approaching;
    elapsed = view === "ready" || (arriving && !still) ? -(returning?.duration ?? 0) : Infinity;
  }
  let chest;
  {
    const g = joint(scene, 3.4, 2, -7.1);
    g.rotation.y = -0.42;
    K.rbox(1, 0.6, 0.7, 0.08, "#b0703f", g, 0, 0.3, 0);
    K.rbox(1.04, 0.12, 0.74, 0.04, "#f2c14e", g, 0, 0.42, 0);
    const lid = joint(g, 0, 0.6, -0.35, "lid");
    K.rbox(1, 0.28, 0.7, 0.1, "#c2814b", lid, 0, 0.12, 0.35);
    const heart = glow("#ff6b6b", 0.9, 0); heart.position.set(0, 0.8, 0); heart.name = "heart"; g.add(heart);
    chest = { g, lid, heart, openAt: -1e9, open: false };
  }

  const { joints: bossJoint } = boss, core = bossJoint("core"), crystals = [0, 1, 2].map((i) => bossJoint(`shield${i}`));
  const coreGlow = glow("#ff7224", 4.9, 0.55);
  coreGlow.material.blending = THREE.AdditiveBlending;
  coreGlow.name = "coreGlow";
  core.add(coreGlow);

  // ---------- 粒子：命中閃光、碎片 ----------
  const fx = [];
  const shard = new THREE.IcosahedronGeometry(1, 0), crystalShard = new THREE.TetrahedronGeometry(1);
  const ice = basic(COLOR.shield);
  function spark(color, size, at, life, { grow = 1, vel = null, fall = 0 } = {}) {
    const s = glow(color, size); s.position.copy(at); scene.add(s);
    fx.push({ o: s, born: performance.now(), life, size, grow, vel, fall });
  }
  function chunks(color, at, n, speed, size, geo = shard) {
    const mat = color instanceof THREE.Material ? color : K.m(color);
    for (let i = 0; i < n; i++) {
      const o = K.mesh(geo, mat, scene, at.x, at.y, at.z); o.scale.setScalar(size * (0.6 + rnd() * 0.6));
      const a = rnd() * Math.PI * 2;
      fx.push({ o, born: performance.now(), life: 900, size: o.scale.x, solid: true, vel: new V3(Math.cos(a) * speed, speed * (1 + rnd()), Math.sin(a) * speed), fall: 14, spin: new V3(rnd() * 8, rnd() * 8, 0) });
    }
  }
  function tickFx(now, dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i], k = (now - f.born) / f.life;
      if (k >= 1) { scene.remove(f.o); if (!f.solid) f.o.material.dispose(); fx.splice(i, 1); continue; }
      if (f.vel) { f.vel.y -= f.fall * dt; f.o.position.addScaledVector(f.vel, dt); }
      if (f.spin) { f.o.rotation.x += f.spin.x * dt; f.o.rotation.y += f.spin.y * dt; }
      if (f.solid) f.o.scale.setScalar(f.size * (1 - k * k));
      else { f.o.scale.setScalar(f.size * mix(1, f.grow, k)); f.o.material.opacity = 1 - k; }
    }
  }

  // ---------- 出招與命中 ----------
  // target 是已存檔的答案。shown 控制模型，命中後稍留幾幀再讓怪物解體。
  let target = null, shown = null, applied = null, shot = null, winAt = null, crumble = null;
  let side = 1;
  const strikes = combat(scene, cam, glow);
  const foeAt = (s) => (s.stage >= s.monsters ? boss : byKey.get(lineup(s.monsters)[s.stage].key));
  function aimPoint({ foe, s }) {
    const point = new V3();
    if (!foe.boss) return foe.model.getWorldPosition(point).addScaledVector(cam.up, foe.station.height * 0.5);
    if (s.shield) return crystals[Math.min(SHIELD, s.hp + s.feedback.damage) - 1].getWorldPosition(point);
    return core.getWorldPosition(point);
  }

  function setState(next) {
    dirty = true;
    const prev = target;
    target = next;
    if (!prev || next.monsters !== prev.monsters) {
      shot = null; shown = next; applied = null;
      if (next.feedback) onContact(false);
      return;
    }
    if (!next.feedback || prev.feedback) {
      if (next.stage !== prev.stage || !next.feedback) shot = null;
      shown = next;
      return;
    }
    if (still) { shown = next; onContact(false); return; }
    const foe = foeAt(next), correct = next.feedback.correct;
    const heavy = correct ? TIER[next.weapon] === "heavy" : foe.boss;
    const now = performance.now();
    if (correct && !heavy) side *= -1;
    shot = { foe, s: next, correct, heavy, side, contact: now + contactTime(next.weapon, correct, foe.boss), landed: false };
    if (!correct) foe.attackAt = now;
  }

  function tickCombat(now) {
    if (!shot) return;
    const { foe, correct, heavy } = shot;
    const age = now - shot.contact;
    if (age >= 0 && !shot.landed) {
      shot.landed = true;
      if (correct) {
        foe.hitAt = now;
        foe.heavy = heavy;
        foe.side = side;
        shot.point = aimPoint(shot);
      }
      onContact(true);
    }
    if (age >= (correct ? heavy ? 205 : 150 : 0)) shown = target;
    if (age > 485) shot = null;
  }

  /**
   * 把 shown 套到畫面上。往「打掉」的方向變（怪物倒下、水晶碎、石板掉、崩塌、寶箱開）要播動畫；
   * 往回變（重來、重新挑戰）與第一次（重新整理）直接擺好。
   */
  function apply() {
    const s = shown; if (!s) return;
    if (applied === s) return;
    const first = applied === null;
    const encounters = lineup(s.monsters);
    foes.forEach((f) => {
      const i = encounters.findIndex(({ key }) => key === f.key);
      // 未選的關卡維持原來的地景，不會突然少了山門。
      const alive = i < 0 || i > s.stage || (i === s.stage && s.hp > 0);
      if (alive === f.visible) return;
      f.visible = alive; f.model.visible = alive;
      if (!alive && !first && !still) {
        const at = f.holder.position.clone().setY(f.holder.position.y + f.station.height * 0.5);
        chunks(f.color, at, 12, 3.2, 0.2);
        spark("#fff3cb", 1.45, at, 230, { grow: 1.7 });
      }
    });
    const crystalsLeft = s.stage >= s.monsters && s.shield ? s.hp : 0;
    crystals.forEach((c, i) => {
      const on = i < crystalsLeft;
      if (on === c.visible) return;
      c.visible = on;
      if (!on && !first && !still && s.stage >= s.monsters) {
        const at = c.getWorldPosition(new V3());
        chunks(ice, at, 9, 3.2, 0.23, crystalShard);
        chunks("#af8d70", at, 6, 2.7, 0.28);
        chunks("#cfb294", at, 4, 3.5, 0.17);
        spark(COLOR.shield, 2.8, at, 460, { grow: 2.4 });
      }
    });
    const plate = bossJoint("plate"), plated = s.stage < s.monsters || crystalsLeft > 0;
    if (plate.visible !== plated) {
      plate.visible = plated;
      if (!plated && !first && !still) {
        // 左右兩半沿中央的縫向外剝落，命中當下就看得見核心。
        plate.children.forEach((panel, i) => {
          const sign = i ? 1 : -1, fall = panel.clone(true);
          panel.matrixWorld.decompose(fall.position, fall.quaternion, fall.scale);
          scene.add(fall);
          const vel = new V3(sign * 5.7, 1.7, 3.5).applyQuaternion(boss.holder.quaternion);
          fx.push({ o: fall, born: performance.now(), life: 950, size: 1, solid: true, vel, fall: 17, spin: new V3(2, sign * 4, 0) });
        });
        spark(COLOR.core, 3.2, core.getWorldPosition(new V3()), 510, { grow: 1.7 });
      }
    }
    const won = s.result === "win";
    if (won && !crumble) startCrumble(first || still);
    if (!won && crumble) endCrumble();
    if (won && winAt === null) winAt = first || still ? performance.now() - 6000 : performance.now();
    if (!won) winAt = null;
    const open = s.stage >= s.monsters;
    if (open !== chest.open) { chest.open = open; chest.openAt = open && !first && !still ? performance.now() : -1e9; }

    applied = s;
  }

  // 崩塌：石像的每一塊往外飛、邊滾邊縮成一小堆碎石；胸口的核心升空、轉快、炸成光點
  function startCrumble(instant) {
    const parts = [];
    boss.model.updateMatrixWorld(true);
    boss.model.traverseVisible((o) => {
      if (!o.isMesh || o.parent === core) return;
      // 每一塊以自己的中心重新定位，落地判斷才準
      const geo = o.geometry.clone(); geo.computeBoundingBox();
      const c = geo.boundingBox.getCenter(new V3()), size = geo.boundingBox.getSize(new V3());
      geo.translate(-c.x, -c.y, -c.z);
      const q = new THREE.Quaternion(), sc = new V3(); o.matrixWorld.decompose(new V3(), q, sc);
      const piece = new THREE.Mesh(geo, o.material); piece.position.copy(c.applyMatrix4(o.matrixWorld)); piece.quaternion.copy(q); piece.scale.copy(sc);
      piece.castShadow = piece.receiveShadow = true; scene.add(piece);
      const out = piece.position.clone().sub(BOSS_AT).setY(0); if (out.lengthSq() < 0.01) out.set(rnd() - 0.5, 0, 1);
      out.normalize();
      parts.push({ o: piece, base: sc.clone(), half: (Math.min(size.x * sc.x, size.y * sc.y, size.z * sc.z)) / 2, vel: new V3(out.x * (2 + rnd() * 2.5), 3 + rnd() * 3, out.z * (2 + rnd() * 2.5) - 0.8), spin: new V3((rnd() - 0.5) * 7, (rnd() - 0.5) * 4, (rnd() - 0.5) * 7), rest: false, landed: false, age: 0 });
    });
    boss.model.visible = false; boss.visible = false;
    crumble = { parts, at: performance.now() };
    if (instant) { for (let i = 0; i < 300; i++) stepCrumble(1 / 60, true); return; }
    const from = core.getWorldPosition(new V3());
    const gem = core.clone();
    gem.position.copy(from);
    scene.add(gem);
    crumble.core = { from, gem, burst: false };
  }
  function stepCrumble(dt, quiet = false) {
    const floor = BOSS_AT.y;
    for (const p of crumble.parts) {
      p.age += dt;
      // 一路縮成原本的一半，最後是一小堆碎石
      p.o.scale.copy(p.base).multiplyScalar(mix(1, 0.5, clamp(p.age / 1.6)));
      if (p.rest) continue;
      p.vel.y -= 16 * dt; p.o.position.addScaledVector(p.vel, dt);
      p.o.rotation.x += p.spin.x * dt; p.o.rotation.y += p.spin.y * dt; p.o.rotation.z += p.spin.z * dt;
      const bottom = floor + p.half * mix(1, 0.5, clamp(p.age / 1.6));
      if (p.o.position.y < bottom) {
        if (!p.landed && !quiet && !still) spark("#e6d8b8", 1.6 + p.half, p.o.position.clone().setY(floor + 0.2), 600, { grow: 2 });
        p.landed = true;
        p.o.position.y = bottom; p.vel.y *= -0.25; p.vel.x *= 0.55; p.vel.z *= 0.55; p.spin.multiplyScalar(0.4);
        if (Math.abs(p.vel.y) < 0.8) p.rest = true;
      }
    }
  }
  function tickCrumble(now, dt) {
    if (!crumble) return;
    stepCrumble(dt);
    const c = crumble.core; if (!c || c.burst) return;
    const k = (now - crumble.at) / 1000;
    if (k < 1.7) {
      c.gem.position.copy(c.from).y += (1 - (1 - clamp(k / 1.7)) ** 3) * 3.6;
      turnCore(c.gem, c.gem.userData.turn + dt * (2 + k * 9));
      c.gem.scale.setScalar(1 + 0.25 * k);
      if (rnd() < 0.5) spark(COLOR.core, 0.5, c.gem.position, 500, { vel: new V3((rnd() - 0.5) * 2, -0.5, (rnd() - 0.5) * 2), grow: 0.2 });
      return;
    }
    c.burst = true;
    const at = c.gem.position.clone();
    scene.remove(c.gem);
    spark("#ffffff", 4, at, 600, { grow: 3 }); spark(COLOR.core, 6, at, 900, { grow: 2.5 });
    for (let i = 0; i < 30; i++) { const a = rnd() * Math.PI * 2, e = (rnd() - 0.3) * Math.PI; spark(COLOR.core, 0.55, at, 1500, { vel: new V3(Math.cos(a) * Math.cos(e) * 6, Math.sin(e) * 6, Math.sin(a) * Math.cos(e) * 6), fall: 3, grow: 0.3 }); }
  }
  function endCrumble() {
    for (const p of crumble.parts) { scene.remove(p.o); p.o.geometry.dispose(); }
    if (crumble.core && !crumble.core.burst) scene.remove(crumble.core.gem);
    crumble = null; boss.visible = true; boss.model.visible = true;
  }

  // ---------- 每一幀的動作 ----------
  function animate(now, t, dt) {
    const s = shown;
    landscape.tick(t, dt);
    if (view === "game") elapsed += dt * 1000;
    if (elapsed >= 0) returning = null;
    const sinceJump = trip ? elapsed - trip.walk - 140 : 0;
    const jump = clamp(sinceJump / LEAP_MS);
    const arc = 4 * jump * (1 - jump);
    const landing = clamp((sinceJump - LEAP_MS) / 210);
    const bounce = Math.sin(landing * Math.PI) * (1 - landing);
    const rise = smooth(sinceJump / RISE_MS);
    for (const f of cast) {
      const active = view === "game" && s && foeAt(s) === f;
      if (!f.visible) continue;
      const wake = !active ? 0 : f.boss ? rise : smooth(jump * 1.65);
      const leap = active && !f.boss ? arc : 0;
      const squash = active && !f.boss ? bounce : 0;
      const m = f.model;
      const age = now - f.hitAt;
      const hold = f.heavy ? 94 : 57;
      const hit = clamp((age - hold) / (f.heavy ? 370 : 290));
      const recoil = smooth(hit / 0.25) * (1 - smooth((hit - 0.25) / 0.75));
      f.flash.value = active ? (f.boss ? 0.52 : 0.86) * (1 - smooth((age - hold * 0.55) / 95)) : 0;
      if (active && age < hold) continue;
      const atk = still ? 1 : clamp((now - f.attackAt) / (f.boss ? 1000 : 750));
      // 反擊先重心後移，再迅速前撲。巨人先舉拳、砸地後才回正。
      const pull = smooth(atk / 0.25) * (1 - smooth((atk - 0.25) / 0.16));
      const strike = f.boss
        ? smooth(atk / 0.42) * (1 - smooth((atk - 0.44) / 0.16))
        : smooth((atk - 0.24) / 0.19) * (1 - smooth((atk - 0.48) / 0.52));
      // 離開偽裝處時就展開肢體，拋物線落地後壓低身體再回彈。
      f.holder.position.lerpVectors(f.hide, f.at, active ? jump : 0);
      f.holder.position.y += leap * Math.min(1.22, f.station.height * 0.42);
      f.holder.rotation.y = mix(f.boss ? 0.38 : 0, trip?.az ?? 0, wake);
      f.holder.scale.set(1 + squash * 0.09, 1 - squash * 0.21, 1 + squash * 0.09);
      const push = f.boss ? 0.24 : f.heavy ? 0.61 : 0.35;
      m.position.set(0, f.boss ? 0 : 0.28 * strike - 0.09 * pull + 0.11 * recoil,
        -push * recoil + (f.boss ? 0 : 1.05 * strike - 0.21 * pull));
      m.rotation.x = -0.29 * push * recoil - leap * 0.14 + (f.boss ? 0 : 0.1 * pull);
      m.rotation.z = f.boss ? 0 : (f.side ?? 1) * recoil * (f.heavy ? 0.09 : 0.17);
      f.pose(wake, t + f.phase, strike);
      if (f.boss && atk > 0.61 && !f.slammed && atk < 1) {
        f.slammed = true;
        chunks("#c9b791", f.holder.localToWorld(new V3(4.4, 0.5, 3.1)), 10, 2.6, 0.27);
      }
      if (atk >= 1) f.slammed = false;
    }
    if (arriving && sinceJump >= (foeAt(s).boss ? RISE_MS : LEAP_MS)) {
      arriving = false;
      const f = foeAt(s);
      if (!still && !f.boss) {
        chunks("#e8bd84", f.at.clone().setY(f.at.y + 0.08), 9, 1.95, 0.084);
      }
      onArrival();
    }

    coreGlow.material.opacity = 0.65 + 0.16 * Math.sin(t * 4);
    // 寶箱
    chest.heart.material.opacity = chestPose(chest.lid, chest.heart, chest.open, now - chest.openAt);
  }

  // ---------- 鏡頭 ----------
  let width = 0, height = 0, free = { top: 0, right: 0, bottom: 0, left: 0 }, view = "tour", tourTime = 0;

  function aim(dt, now) {
    const fw = Math.max(80, width - free.left - free.right), fh = Math.max(80, height - free.top - free.bottom);
    const fit = (w, h) => Math.max(h * height / fh, w * height / fw);
    let ox = (free.right - free.left) / 2, oy = (free.bottom - free.top) / 2;
    if (!trip) {
      if (!still) tourTime += dt;
      const az = (32 + 12 * Math.sin(tourTime * 0.17)) * DEG, el = 31 * DEG;
      cam.fov = 14;
      depth.value = fit(58, 38) / (2 * Math.tan(cam.fov * DEG / 2));
      cam.position.setFromSphericalCoords(depth.value, Math.PI / 2 - el, az).y -= 0.45;
      cam.lookAt(0, -0.45, 0);
      oy += height * 0.052;
    } else if (view === "ready") {
      if (!still) scenicTime += dt;
      const u = (scenicTime / PANORAMA_SECONDS) % 1;
      cam.position.copy(dolly.getPoint(u));
      scenicTarget.copy(focusPath.getPoint(u));
      cam.lookAt(scenicTarget);
      depth.value = cam.position.distanceTo(scenicTarget);
      cam.fov = 43 + 12 * clamp(1.65 - width / height);
      ox = 0;
      oy = width >= 768 ? height * 0.045 : -free.top * 0.35;
    } else {
      const { path, length, end, az, walk, previous } = trip;
      const start = previous ? smooth(elapsed / 300) : 1;
      const f = foeAt(target), { height: h, width: w } = f.station;
      const progress = distanceFraction(Math.max(0, elapsed), walk);
      const settle = smooth((elapsed - walk * 0.63) / (walk * 0.37 + 120));
      const p = path.getPoint(progress);
      const look = f.key === "gate" ? 4.6 : 2.35;
      const ahead = path.getPoint(clamp(progress + look / length));
      const behind = path.getPoint(clamp(progress - look * 0.75 / length));
      const turn = Math.atan2(behind.x - ahead.x, behind.y - ahead.y);
      const yaw = mix(previous?.yaw ?? turn, mix(turn, az, settle), start);
      const steps = Math.PI * 2 * progress * Math.round(length / 1.31);
      const bob = Math.sin(steps) * 0.031 * Math.sin(Math.PI * progress);
      const bridge = 0.19 * smooth((p.x + 7.7) / 0.68) * smooth((-3.3 - p.x) / 0.68);
      const stairs = 2 * smooth((-p.y - 1) / 3);
      cam.position.set(p.x, EYE + bridge + stairs + bob, p.y);
      // 只轉頭、抬眼，答題框大小變化不把人往後推。巨人崩塌時由原地跟著核心看。
      const distance = Math.hypot(end.x - f.at.x, end.y - f.at.z);
      const focus = f.at.y + h * 0.49;
      const since = elapsed - walk - 140;
      const jump = clamp(since / LEAP_MS);
      const lift = f.boss ? -3.2 * (1 - smooth(since / RISE_MS)) : 4 * jump * (1 - jump) * h * 0.31;
      const win = winAt === null ? 0 : now - winAt;
      const lookY = focus + lift + 1.1 * smooth(win / 1550) - 5.1 * smooth((win - 1850) / 1500);
      const pitch = mix(mix(previous?.pitch ?? -0.09, -0.09, start), Math.atan2(lookY - cam.position.y, distance), settle);
      cam.rotation.set(pitch, yaw, 0, "YXZ");
      if (shot) {
        const age = now - shot.contact, strength = shot.heavy ? 0.024 : 0.014;
        if (age < 0 && shot.correct) {
          const draw = Math.sin(Math.PI * clamp(-age / contactTime(shot.s.weapon, true, f.boss)));
          if (shot.s.weapon === "light") cam.rotation.z += shot.side * draw * 0.024;
          cam.rotation.x += strength * draw;
        } else if (age >= 0) {
          // 命中瞬間才震，快速衰減。反擊時視線往後仰，斬擊帶出揮刀的方向。
          const kick = strength * Math.exp(-age / 88);
          cam.rotation.x += (shot.correct ? -1 : 1.7) * kick * Math.cos(age * 0.065);
          cam.rotation.y += kick * shot.side * Math.sin(age * 0.088);
          cam.rotation.z += kick * shot.side * Math.cos(age * 0.045);
        }
      }
      depth.value = distance;
      const size = f.boss ? fit(w * 1.07, h * 1.21) : fit(w * 1.21, h * 1.42);
      const fov = 2 * Math.atan(size / (2 * distance)) / DEG;
      const k = still ? 1 : 1 - Math.exp(-dt * 12);
      cam.fov = mix(cam.fov, mix(68, fov, settle), !previous && elapsed < 85 ? 1 : k);
      ox = mix(previous?.ox ?? 0, ox * settle, start);
      oy = mix(previous?.oy ?? 0, oy * settle, start);
      if (returning) {
        // 先越過樹梢再降到眼高，最後一小段垂直落在起點，不會穿過車廂。
        const k = smooth(1 + elapsed / returning.duration);
        const ground = (1 - k) ** 2;
        cam.position.x = mix(cam.position.x, returning.from.x, ground);
        cam.position.z = mix(cam.position.z, returning.from.z, ground);
        cam.position.y = mix(returning.from.y, EYE, k * k);
        cam.quaternion.slerp(returning.rotation, 1 - k);
        cam.fov = mix(returning.fov, cam.fov, k);
        depth.value = mix(returning.focus, distance, k);
        ox = mix(returning.ox, ox, k);
        oy = mix(returning.oy, oy, k);
      }
    }
    cam.near = Math.max(0.14, depth.value - 47);
    cam.far = depth.value + 85;
    cam.aspect = width / height;
    cam.setViewOffset(width, height, ox, oy, width, height);
    cam.updateMatrixWorld();
  }

  function render(now, dt) {
    const t = still ? 0 : now / 1000;
    tickCombat(now);
    apply();
    animate(now, t, dt);
    tickCrumble(now, dt);
    tickFx(now, dt);
    aim(dt, now);
    const point = shot && (shot.correct
      ? shot.point ?? aimPoint(shot)
      : new V3(0, (free.bottom - free.top) / height, 0.85).unproject(cam));
    strikes.tick(shot, now, point);
    renderer.render(scene, cam);
  }

  let last = performance.now(), raf = 0, dead = false, dirty = true;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    quality.frame(now);
    if (width > 1 && height > 1 && (!still || dirty)) {
      render(now, dt);
      dirty = false;
    }
  }
  raf = requestAnimationFrame(frame);
  const lost = (e) => { e.preventDefault(); if (!dead) onLost(); };
  canvas.addEventListener("webglcontextlost", lost);

  const instance = {
    /** insets 是畫布四邊被頂列、設定卡、題目框蓋住多少 */
    resize(w, h, insets) {
      dirty = true;
      const sized = w !== width || h !== height;
      width = w; height = h; if (EDGES.some((e) => insets[e] !== free[e])) free = { ...insets };
      if (w < 2 || h < 2) return;
      if (sized) { quality.size(w, h); render(performance.now(), 0); }
    },
    show,
    setState,
    dispose() {
      quality.dispose();
      dead = true; cancelAnimationFrame(raf); canvas.removeEventListener("webglcontextlost", lost);
      const materials = new Set();
      scene.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        o.geometry?.dispose();
        if (o.material) materials.add(o.material);
      });
      materials.forEach((m) => m.dispose());
      shard.dispose(); crystalShard.dispose(); ice.dispose();
      sun.shadow.dispose();
      glowTex.dispose();
      renderer.dispose();
    },
    // 匯出給自己的引擎用（scripts/launcher/export-unit.mjs quest）：地景烘成一份，怪物、寶箱、招式留著關節
    get exportable() {
      brighten();
      const chunk = (color) => K.m(color), debris = ["#af8d70", "#cfb294", "#c9b791", "#e8bd84", ...MONSTERS.map((m) => m.color)];
      const { flock, streaks, smoke, chimney } = landscape;
      return {
        scene, sun, cam, exact: true,
        dyn: [
          ...cast.map((f, i) => ({ o: f.holder, role: "foe", i, extra: { key: f.key }, merge: !f.boss })),
          { o: chest.g, role: "chest", merge: true },
          { o: strikes.root, role: "combat" },
          ...streaks.map((o, i) => ({ o, role: "streak", i })),
          ...smoke.map((o, i) => ({ o, role: "smoke", i })),
          ...flock.sets.map(({ im }, i) => ({ o: im, role: "flock", i })),
        ],
        mats: Object.fromEntries(debris.map((color) => [color, chunk(color)])),
        extra: () => ({ chimney: chimney.toArray(), flock: flockFile(flock) }),
      };
    },
  };
  // 塊面的明暗最高到 1.03，場景檔的頂點色存不下超過 1 的：除下來的倍率移到材質上，畫面不變
  let bright = false;
  function brighten() {
    if (bright) return;
    bright = true;
    const seen = new Set();
    scene.traverse(({ geometry, material }) => {
      if (geometry && !geometry.attributes.normal) geometry.computeVertexNormals(); // 招式的平面沒存法線，匯出器要
      if (!material?.vertexColors || material.uniforms.uTint.value) return;
      const c = geometry.attributes.color;
      for (let i = 0; i < c.count; i++) { c.setX(i, c.getX(i) / 1.05); c.setY(i, c.getY(i) / 1.05); }
      c.needsUpdate = true;
      if (seen.has(material)) return;
      seen.add(material);
      for (const key of ["uTop", "uLeft", "uRight"]) material.uniforms[key].value.multiplyScalar(1.05);
    });
  }
  if (process.env.NODE_ENV === "development") Object.assign(window, { __quest: instance });
  return instance;
}

/** 羊的關節與動作參數，components/home-lite/folk.ts 照著動 */
function flockFile({ stage, actors, sets }) {
  const list = [];
  stage.traverse((o) => { if (o !== stage) list.push(o); });
  list.unshift(stage);
  const at = (o) => (o ? list.indexOf(o) : -1);
  return {
    joints: list.map((o) => ({ parent: o === stage ? -1 : at(o.parent), p: o.position.toArray(), r: [o.rotation.x, o.rotation.y, o.rotation.z], s: o.scale.toArray() })),
    sets: sets.map(({ list: nodes }) => nodes.map(({ o }) => at(o))),
    actors: actors.map((a) => ({
      root: at(a.root), body: at(a.body), top: at(a.top), neck: at(a.neck), legs: a.legs.map(at), arms: a.arms.map(at),
      home: a.home.toArray(), turn: a.turn, phase: a.phase, to: a.to?.toArray() ?? null, pose: a.pose ?? null, sheep: !!a.sheep, duck: !!a.duck,
    })),
  };
}
