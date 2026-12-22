// 領地戰決勝：抬頭看天空，閃一道贏家顏色的光，一塊土地拖著光從那裡衝下來，砸在決勝的那一格；其他土地被震得彈起來、翻一整圈、落回自己的格子。
// 這一手才換手的土地在翻的途中換色。鏡頭與慢動作也在這裡，用自己的時間軸，放慢時土地跟著慢。
import * as THREE from "three";
import { clamp, mix, smooth } from "@/components/home/islands/models";

const V3 = THREE.Vector3, DEG = Math.PI / 180, TURN = Math.PI * 2;
/** 切到天空、閃光、板子從遠處出來、切到後面追、落地（秒），落地後多久交給結果畫面 */
const LOOK = 0.35, GLINT = 1, OUT = 1.9, CHASE = 2.95, HIT = 4.1, AFTER = 3.8;
/** 下墜的音檔 3.2 秒，結尾對上落地 */
const CAST = HIT - 3.2;
const GRAVITY = 30, PUFFS = 320;
/** 衝擊波的圈 */
export const ringGeometry = () => new THREE.RingGeometry(0.86, 1, 72).rotateX(-Math.PI / 2);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/**
 * @param {object} o
 * @param {THREE.Object3D} o.root 島；特效掛在自己的群組裡，dispose 一次收乾淨
 * @param {THREE.Mesh[]} o.tiles 每塊有 home（格子中心）與 owner（這一手之後是誰的）
 * @param {THREE.Group[]} o.towers 兩座城塔，跟著震一下
 * @param {number} o.target 砸下來的是哪一塊
 * @param {number} o.rest 土地平放時的高度
 * @param {number} o.span 最後要框進畫面的寬度
 * @param {(tile: THREE.Mesh) => void} o.dye 換成現在主人的顏色
 * @param {{ main: string, light: string }} o.color 贏家的顏色
 * @param {() => void} o.onCast 開始播下墜的聲音
 * @param {() => void} o.onGlint
 * @param {() => void} o.onImpact
 * @param {() => void} o.onDone
 */
export function createFinale({ root, tiles, towers, target, rest, span, dye, color, onCast, onGlint, onImpact, onDone }) {
  const g = new THREE.Group(); root.add(g);
  const hero = tiles[target], to = hero.home.clone().setY(rest), side = to.x < 0 ? -1 : 1;

  const eye = new V3(to.x + side * 6, 3, to.z + 26), sky = to.clone().add(new V3(-side * 24, 62, -8));
  /** 板子從閃光正後方很遠的地方來：一開始只是一個點，靠近才變大 */
  const far = eye.clone().lerp(sky, 3.5), NEAR = 0.2;
  const glow = (c, opacity = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });

  // ---------- 天空：平常的背景是透明的紙，只有這一段抬頭看得到 ----------
  const domeGeo = new THREE.SphereGeometry(420, 32, 24), shades = [], low = new THREE.Color("#f6f6ea"), top = new THREE.Color("#b4e0ef");
  for (let i = 0, p = domeGeo.attributes.position; i < p.count; i++) shades.push(...low.clone().lerp(top, smooth(p.getY(i) / 380)).toArray());
  domeGeo.setAttribute("color", new THREE.Float32BufferAttribute(shades, 3));
  g.add(new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false })));
  // 雲：上面白、底下淡藍，一顆球自己漸層，疊起來才不會有鋸齒的交界
  const cloudGeo = new THREE.SphereGeometry(1, 28, 20), tones = [], belly = new THREE.Color("#cfe6f1"), crown = new THREE.Color("#ffffff");
  for (let i = 0, p = cloudGeo.attributes.position; i < p.count; i++) tones.push(...belly.clone().lerp(crown, smooth(p.getY(i) * 0.9 + 0.75)).toArray());
  cloudGeo.setAttribute("color", new THREE.Float32BufferAttribute(tones, 3));
  const white = new THREE.MeshBasicMaterial({ vertexColors: true });
  // 排在板子來的那條線兩旁，不擋住它
  const clouds = [[-88, 100, -40, 8], [-6, 118, -44, 10], [-96, 134, -60, 9], [-64, 74, -40, 6], [-46, 196, -70, 10]].map(([x, y, z, size]) => {
    const c = new THREE.Group(); c.name = "cloud"; c.position.set(to.x + side * x, y, to.z + z); g.add(c);
    for (const [cx, cy, r] of [[-1.3, 0, 0.7], [-0.45, 0.4, 1], [0.6, 0.25, 0.85], [1.45, -0.05, 0.6]]) {
      const puffy = new THREE.Mesh(cloudGeo, white); puffy.position.set(cx * size, cy * size, 0); puffy.scale.setScalar(r * size); c.add(puffy);
    }
    return c;
  });

  // ---------- 閃光：四角星加一圈光環，永遠正對鏡頭 ----------
  const star = new THREE.Group(); star.name = "star"; star.position.copy(sky); star.visible = false; g.add(star);
  const spike = new THREE.Shape();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TURN, d = i % 2 ? 0.085 : 1; spike[i ? "lineTo" : "moveTo"](Math.cos(a) * d, Math.sin(a) * d); }
  const spikeGeo = new THREE.ShapeGeometry(spike), haloGeo = new THREE.CircleGeometry(1, 48), loopGeo = new THREE.RingGeometry(0.9, 1, 64);
  const [halo, loop, beam, spark] = [[haloGeo, color.light, 0.5], [loopGeo, color.main, 0.9], [spikeGeo, color.main, 1], [spikeGeo, "#ffffff", 1]].map(([geo, c, a], i) => { const m = new THREE.Mesh(geo, glow(c, a)); m.position.z = i * 0.2; star.add(m); return m; });

  // 從天上下來的是另外一塊，原本那塊留在格子裡，砸到時才換掉
  const drop = new THREE.Mesh(hero.geometry, hero.material); drop.name = "drop"; drop.owner = hero.owner; drop.castShadow = true; drop.visible = false; dye(drop); g.add(drop);

  // ---------- 板子衝下來時拖的光，跟城堡戰的火球同一種層次 ----------
  const comet = new THREE.Group(); comet.name = "comet"; comet.visible = false; g.add(comet);
  comet.quaternion.setFromUnitVectors(new V3(0, 1, 0), far.clone().sub(to).normalize());
  for (const [r, h, c, a] of [[1.9, 19, color.main, 0.45], [1.3, 13, color.light, 0.6], [0.7, 8, "#ffffff", 0.75]]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 20, 1, true), glow(c, a)); m.position.y = h / 2 + 0.9; comet.add(m); }

  // ---------- 塵土：一個 InstancedMesh ----------
  const dot = new THREE.Object3D(), tint = new THREE.Color();
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial(), PUFFS);
  puffs.name = "puffs"; puffs.frustumCulled = false; g.add(puffs);
  const live = Array.from({ length: PUFFS }, () => ({ left: 0, life: 1, size: 0, weight: 0, p: new V3(), v: new V3() }));
  let next = 0;
  dot.scale.setScalar(0); dot.updateMatrix();
  for (let i = 0; i < PUFFS; i++) { puffs.setMatrixAt(i, dot.matrix); puffs.setColorAt(i, tint); }
  function puff(p, v, size, life, color, weight = 0) {
    const i = (next = (next + 1) % PUFFS);
    Object.assign(live[i], { size, life, left: life, weight }); live[i].p.copy(p); live[i].v.copy(v);
    puffs.setColorAt(i, tint.set(color)); puffs.instanceColor.needsUpdate = true;
  }

  // ---------- 衝擊波 ----------
  let waves = [];
  const ringGeo = ringGeometry();
  function wave(color, size, dur, delay) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false })); m.position.set(to.x, rest + 0.3, to.z); g.add(m);
    waves.push({ t: -delay, dur, tick(k) { m.scale.setScalar(1 + (1 - (1 - k) ** 2.4) * size); m.material.opacity = 0.85 * (1 - k); } });
  }

  // 其他土地照離爆點的遠近依序彈起來：越近彈越高、在空中越久，落地時剛好翻完一圈
  const jumps = tiles.filter((o) => o !== hero).map((tile) => {
    const away = tile.home.clone().setY(0).sub(hero.home.clone().setY(0)), far = away.length(), high = 2 + 4.6 * Math.exp(-far / 9);
    return { tile, at: far * 0.04, air: Math.sqrt((8 * high) / GRAVITY), high, axis: new V3(away.z, 0, -away.x).normalize(), landed: false };
  });

  function slam() {
    wave("#fffdf5", span * 0.95, 1.1, 0); wave(color.light, span * 0.7, 1, 0.1); wave("#fffdf5", span * 0.45, 0.8, 0.22);
    for (let i = 0; i < 120; i++) { const a = Math.random() * TURN, v = 5 + Math.random() * 9; puff(new V3(to.x + Math.cos(a) * 1.2, rest, to.z + Math.sin(a) * 1.2), new V3(Math.cos(a) * v, 1 + Math.random() * 4, Math.sin(a) * v), 0.22 + Math.random() * 0.4, 0.7 + Math.random() * 0.8, pick(["#fffdf5", "#e8dcc4", "#d9c6a4"])); }
    // 溝裡的土塊濺起來再掉回去
    for (let i = 0; i < 70; i++) { const a = Math.random() * TURN, v = 3 + Math.random() * 8; puff(to, new V3(Math.cos(a) * v, 7 + Math.random() * 10, Math.sin(a) * v), 0.1 + Math.random() * 0.14, 1.2 + Math.random() * 0.6, pick(["#b48a62", "#8f6a48", "#c49a70"]), GRAVITY * 0.8); }
    onImpact();
  }

  // ---------- 鏡頭：站在棋盤旁抬頭看天空 → 追在它後面俯衝 → 落地慢動作 → 繞著棋盤升起來 ----------
  function look(eye, f) { const d = eye.clone().sub(f), l = d.length(); return { f, az: Math.atan2(d.x, d.z), el: Math.asin(d.y / l), d: l }; }
  function pose(t, wide) {
    if (t < LOOK) return null; // 還在正上方
    // cut 換號就是剪接，直接切過去；同一個 cut 裡才平滑移動
    if (t < CHASE) {
      const k = smooth((t - LOOK) / (GLINT - LOOK - 0.1));
      // 一開始看得到樹梢，再抬頭到閃光那裡；板子出來後跟著它
      return { cut: 1, ...look(eye, new V3(to.x - side * 4, 16, to.z - 20).lerp(sky.clone().lerp(drop.position, t < OUT ? 0 : 0.8 * smooth((t - OUT) / 0.5)), k)), roll: side * 0.06 * k, rate: 14 };
    }
    if (t < HIT) {
      const k = clamp((t - CHASE) / (HIT - CHASE)), dir = new V3(-side * 0.5, mix(1.5, 0.55, smooth(k)), 1.1).normalize(), el = Math.asin(dir.y);
      // 板子和它要砸的那一格一直同時在畫面裡，越近拉得越近
      const f = drop.position.clone().lerp(to, mix(0.45, 0.3, k)), gap = drop.position.distanceTo(to) * Math.cos(el);
      return { cut: 2, f, az: Math.atan2(dir.x, dir.z), el, d: Math.max(25 * wide, gap * 3.9 * Math.sqrt(wide)), roll: side * 0.1 * Math.sin(k * Math.PI), rate: 16 };
    }
    const u = t - HIT, k = smooth((u - 0.9) / 2.4);
    return {
      cut: 2, f: to.clone().setY(2.2).multiply(new V3(0.8, 1, 0.8)).lerp(new V3(), k), az: (side * mix(-38, 24, k) + side * Math.max(0, u - 3) * 2.2) * DEG,
      el: mix(23, 46, k) * DEG, d: mix(28 + u * 2, span * 2, k) * wide, roll: side * 0.05 * (1 - k), rate: mix(7, 4, k),
    };
  }

  let t = 0, acc = 0, shake = 0, slow = 0, cast = false, glint = false, hit = false, done = false;
  return {
    /** 畫面晃動的量，0 是不晃 */
    get shake() { return shake; },
    /** null 是沿用遊戲中的鏡頭 */
    pose: (wide) => pose(t, wide),
    /** eye 是鏡頭的位置與方向，閃光要正對它 */
    tick(real, eye) {
      // 落地後放慢，土地停在半空中翻的樣子看得清楚
      const dt = real * (slow > 0 ? 0.35 : 1); slow = Math.max(0, slow - real); t += dt;
      shake *= Math.exp(-real * 4.5);
      if (!hit) {
        if (t >= GLINT) {
          if (!glint) { glint = true; onGlint(); }
          // 閃光完全消失後，板子才從遠處出來
          drop.visible = comet.visible = t >= OUT;
          const b = clamp((t - GLINT) / 0.8), open = 1 - (1 - b) ** 4, fade = 1 - b * b;
          star.quaternion.copy(eye.quaternion); star.visible = b < 1;
          halo.scale.setScalar(4 + open * 15); halo.material.opacity = 0.5 * fade; loop.scale.setScalar(2 + open * 30); loop.material.opacity = 0.9 * (1 - b);
          beam.scale.set(6 + open * 22, 6 + open * 22, 1); beam.rotation.z = b * 0.5; beam.material.opacity = fade; spark.scale.set(4 + open * 13, 4 + open * 13, 1); spark.rotation.z = b * 0.5; spark.material.opacity = fade;
          // 抬頭看的那段等速靠近，越近看起來變大得越快；切到後面追之後越落越快，最後翻平
          const near = clamp((t - OUT) / (CHASE - OUT)), k = clamp((t - CHASE) / (HIT - CHASE)), flat = 1 - smooth(k);
          const left = k > 0 ? NEAR * (1 - 0.3 * k - 0.7 * k ** 3) : mix(1, NEAR, near);
          drop.position.lerpVectors(to, far, left); drop.rotation.set((flat + 1 - near) * TURN * 1.5, 0, (flat + 1 - near) * TURN * 0.5);
          drop.scale.setScalar(k > 0 ? mix(1.6, 1, k) : mix(0.6, 2, clamp(near * 3))); comet.position.copy(drop.position); comet.scale.setScalar(drop.scale.x * 0.9);
          if (t >= OUT) for (acc += dt; acc > 0.02; acc -= 0.02) {
            const at = new V3((Math.random() - 0.5) * 4, 4 + Math.random() * 6, (Math.random() - 0.5) * 4).applyQuaternion(comet.quaternion).add(drop.position);
            puff(at, new V3((Math.random() - 0.5) * 3, 3, (Math.random() - 0.5) * 3), (0.15 + Math.random() * 0.45) * comet.scale.x, 0.5 + Math.random() * 0.5, pick([color.main, color.light, "#ffffff"]));
          }
          shake = Math.max(shake, k * k * 0.2);
          if (k === 1) { hit = true; slow = 0.95; shake = 1.5; drop.visible = comet.visible = star.visible = false; dye(hero); slam(); }
        }
        if (!cast && t >= CAST) { cast = true; onCast(); }
        for (const [i, c] of clouds.entries()) c.position.x += dt * side * (1 + i * 0.3);
      } else {
        const u = t - HIT;
        // 砸進土裡一點再回彈
        hero.position.y = rest - 0.24 * Math.exp(-u * 7) * Math.cos(u * 22);
        for (const o of jumps) {
          const k = clamp((u - o.at) / o.air), after = u - o.at - o.air;
          if (k >= 0.25) dye(o.tile);
          o.tile.quaternion.setFromAxisAngle(o.axis, k < 1 ? k * TURN : 0);
          o.tile.position.y = rest + (k < 1 ? 4 * o.high * k * (1 - k) : 0.3 * Math.exp(-after * 8) * Math.abs(Math.sin(after * 16)));
          if (k === 1 && !o.landed) {
            o.landed = true; shake = Math.max(shake, 0.16);
            for (let i = 0; i < 4; i++) { const a = Math.random() * TURN; puff(new V3(o.tile.home.x + Math.cos(a), rest, o.tile.home.z + Math.sin(a)), new V3(Math.cos(a) * 3, 1, Math.sin(a) * 3), 0.14 + Math.random() * 0.16, 0.5, "#e8dcc4"); }
          }
        }
        for (const [i, o] of towers.entries()) { const e = Math.exp(-u * 2.4); o.rotation.z = (i ? 1 : -1) * 0.13 * e * Math.sin(u * 13); o.position.y = 0.9 * e * Math.abs(Math.sin(u * 7)); }
        if (!done && u > AFTER) { done = true; onDone(); }
      }
      live.forEach((o, i) => {
        if (o.left <= 0) return;
        o.left -= dt; o.v.y -= o.weight * dt; o.p.addScaledVector(o.v, dt); o.v.multiplyScalar(Math.exp(-dt * (o.weight ? 0.3 : 2.4)));
        if (o.p.y < 0.2) { o.p.y = 0.2; o.v.multiplyScalar(0.3); }
        dot.position.copy(o.p); dot.scale.setScalar(o.left > 0 ? o.size * Math.min(1, (o.left / o.life) * 1.8) : 0); dot.updateMatrix(); puffs.setMatrixAt(i, dot.matrix);
      });
      puffs.instanceMatrix.needsUpdate = true;
      waves = waves.filter((w) => { w.t += dt; const k = clamp(w.t / w.dur); if (w.t > 0) w.tick(k); return k < 1; });
    },
    dispose() {
      g.traverse((o) => { if (o.isMesh && o !== drop) { o.geometry.dispose(); o.material.dispose(); } });
      puffs.dispose(); g.removeFromParent();
      for (const o of towers) { o.rotation.z = 0; o.position.y = 0; }
    },
  };
}
