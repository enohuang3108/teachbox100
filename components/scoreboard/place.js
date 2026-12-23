// 計分板的 3D：首頁世界裡的一場運動會。設定頁設幾組就在草地插幾面旗，記分牌自己輪流翻；
// 兩隊 PK 開始後鏡頭推近，那塊翻頁記分牌就是計分板。
import * as THREE from "three";
import { clamp, outBack } from "@/components/home/islands/models";
import { CANVAS_FAMILY, paintText } from "@/lib/canvas-font";
import { newCanvas } from "@/lib/gl/canvas";
import { MAX_TEAMS, flagColor } from "@/lib/scoreboard/rules";

/** 紅藍兩隊用 P 畫：不跟著季節換色，才跟旗子、設定卡的色塊同一個紅、同一個藍 */
const RED = flagColor(0), BLUE = flagColor(1), CREAM = "#fff3dc", GOLD = "#f2c14e", IRON = "#3b4560", TIMBER = "#a8744c", WOOD = "#c58a5f";
/** 記分牌：中心高度、一張數字頁的寬高、四張的 x */
const BOARD = { y: 8.1, w: 3.5, h: 5.2, xs: [-6.1, -2.35, 2.35, 6.1] };
/** 頒獎台的 x：緊貼記分牌右邊，設定卡才不會蓋到 */
const PODIUM = 12.9;
/** 翻一頁幾秒、設定頁隔多久翻一次、翻到底是幾度（從前面往上掀過橫桿，貼到木板背後） */
const FLIP = 0.62, EVERY = 2.6, OVER = -350 * (Math.PI / 180);

/** 一個數字的貼圖 */
function numeral(w, h, paper, ink, picture, redraw, size = 0.86, res = 384) {
  const canvas = newCanvas(res, Math.round((res * h) / w)), c = canvas.getContext("2d"), map = new THREE.CanvasTexture(canvas); map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), picture(map)); mesh.receiveShadow = true;
  let now = null;
  return {
    mesh,
    write(value) {
      if (value === now) return;
      now = value;
      paintText("0123456789", () => {
        if (now !== value) return;
        c.fillStyle = paper; c.fillRect(0, 0, canvas.width, canvas.height);
        c.fillStyle = ink; c.textAlign = "center"; c.textBaseline = "alphabetic"; c.font = `900 ${canvas.height * size}px ${CANVAS_FAMILY}`;
        c.fillText(String(value), canvas.width / 2, canvas.height * (0.5 + size * 0.36));
        map.needsUpdate = true; redraw();
      });
    },
  };
}

/** 旗子插在哪：十面以內一排，再多排成好幾排，前後錯開 */
function plant(count) {
  const rows = count <= 10 ? 1 : count <= 20 ? 2 : count <= 30 ? 3 : 4, per = Math.ceil(count / rows), size = [1.3, 1.12, 1, 0.94][rows - 1];
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / per), many = Math.min(per, count - row * per), k = i - row * per - (many - 1) / 2, gap = Math.min(2.6, 17.5 / Math.max(1, per - 1));
    return { x: k * gap + (row % 2 ? gap / 2 : 0) + 0.6, z: 8.6 - ((rows - 1) / 2) * 1.9 + row * 1.9 - (k * gap) ** 2 * 0.012, size };
  });
}

/** set({ count, scores })：scores 是兩隊 PK 的分數，null 是還在設定頁 */
export function fieldPlace({ K, P, g, F, theme, still, redraw, picture }) {
  const { m, mesh, slab, box, rbox, cyl } = K, { people } = theme, gold = m(GOLD);

  // ---------- 記分牌：兩根柱子、下緣的木架，數字頁掛在橫桿上往後翻 ----------
  const top = BOARD.y + BOARD.h / 2, left = -8.9, right = 8.9;
  for (const x of [left, right]) {
    cyl(0.42, 0.5, top + 1.1, TIMBER, g, x, (top + 1.1) / 2, 0, 14); mesh(new THREE.SphereGeometry(0.62, 18, 12), gold, g, x, top + 1.5, 0);
    cyl(0.72, 0.86, 0.8, IRON, g, x, 0.4, 0, 14);
    for (const s of [-1, 1]) { const leg = box(0.42, 4.4, 0.42, TIMBER, g, x, 1.7, s * 1.35); leg.rotation.x = -s * 0.66; }
  }
  const rod = cyl(0.2, 0.2, right - left, IRON, g, 0, top + 0.16, 0, 12); rod.rotation.z = Math.PI / 2;
  // 頁的後面是一塊木板（兩邊伸到柱子後面，不然中間會漏光），下面一條紅藍的底座
  rbox(right - left + 0.2, BOARD.h + 0.7, 0.36, 0.14, WOOD, g, 0, BOARD.y - 0.25, -0.62);
  for (const [s, color] of [[-1, RED], [1, BLUE]]) P.rbox(8.1, 1.15, 1, 0.24, color, g, s * 4.23, BOARD.y - BOARD.h / 2 - 0.75, -0.1);
  rbox(right - left + 0.6, 0.42, 1.3, 0.16, TIMBER, g, 0, BOARD.y - BOARD.h / 2 - 1.5, -0.1);
  for (const y of [BOARD.y + 1, BOARD.y - 1]) mesh(new THREE.SphereGeometry(0.36, 16, 12), gold, g, 0, y, 0.05);

  const slots = BOARD.xs.map((x, i) => {
    const color = i < 2 ? RED : BLUE, digit = () => numeral(BOARD.w - 0.3, BOARD.h - 0.3, color, CREAM, picture, redraw), under = digit(), over = digit();
    P.rbox(BOARD.w, BOARD.h, 0.16, 0.07, color, g, x, BOARD.y, -0.16);
    under.mesh.position.set(x, BOARD.y, -0.06); g.add(under.mesh);
    const page = new THREE.Group(); page.position.set(x, top, 0.06); g.add(page);
    P.rbox(BOARD.w, BOARD.h, 0.1, 0.05, color, page, 0, -BOARD.h / 2, 0); over.mesh.position.set(0, -BOARD.h / 2, 0.07);
    K.bake(page, []); page.add(over.mesh);
    for (const s of [-1, 1]) { const ring = mesh(new THREE.TorusGeometry(0.3, 0.085, 8, 18).rotateY(Math.PI / 2), m(IRON), g, x + s * 0.95, top + 0.14, 0.02); ring.castShadow = false; }
    return { page, under, over, at: 1, back: false, value: 0 };
  });

  // ---------- 萬國旗：從記分牌兩邊拉到前面的矮柱 ----------
  const pennants = [people.yellow, people.blue, people.red, people.green, people.orange, people.cream];
  for (const [s, x, z] of [[-1, -8.6, 9.4], [1, 13.4, 7.6]]) {
    const from = new THREE.Vector3(s * 8.9, top + 1.2, 0), to = new THREE.Vector3(x, 6.4, z), mid = from.clone().lerp(to, 0.5); mid.y -= 1;
    cyl(0.16, 0.2, 6.6, IRON, g, x, 3.3, z, 10); mesh(new THREE.SphereGeometry(0.34, 14, 10), gold, g, x, 6.75, z);
    const line = new THREE.CatmullRomCurve3([from, mid, to]), n = 9;
    const cord = mesh(new THREE.TubeGeometry(line, 14, 0.045, 5), m(IRON), g); cord.castShadow = false;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.7) / (n + 0.4), p = line.getPoint(u), t = line.getTangent(u), tri = new THREE.Shape(); tri.moveTo(-0.46, 0); tri.lineTo(0.46, 0); tri.lineTo(0, -1.15); tri.closePath();
      const o = mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.05, bevelEnabled: false }), m(pennants[i % pennants.length]), g, p.x, p.y, p.z); o.rotation.y = Math.atan2(-t.z, t.x); o.castShadow = false;
    }
  }

  // ---------- 跑道：草地前緣一條，三道 ----------
  const lane = { z: 12.6, d: 4.2 }, clay = m("#d8805c", { top: "#e08d68", right: "#c26d4c" }), chalk = m(CREAM, { top: "#fff8e8", right: "#fff8e8" });
  const track = mesh(new THREE.BoxGeometry(27.4, 0.06, lane.d), clay, g, 5.3, 0.04, lane.z); track.castShadow = false;
  for (let i = 0; i <= 3; i++) mesh(new THREE.BoxGeometry(27.4, 0.04, 0.11), chalk, g, 5.3, 0.08, lane.z - lane.d / 2 + 0.06 + (i * (lane.d - 0.12)) / 3).castShadow = false;
  mesh(new THREE.BoxGeometry(0.34, 0.04, lane.d), chalk, g, -4.6, 0.08, lane.z).castShadow = false;

  // ---------- 頒獎台 ----------
  const podium = [];
  for (const [i, [dx, h]] of [[0, 1.7], [-2.05, 1.15], [2.05, 0.8]].entries()) {
    rbox(2, h, 2, 0.12, CREAM, g, PODIUM + dx, h / 2, 1.8); rbox(2.06, 0.16, 2.06, 0.06, i ? "#c9d2de" : GOLD, g, PODIUM + dx, h, 1.8);
    const no = numeral(0.72, 0.72, CREAM, "#3b4560", picture, redraw, 1, 128); no.write(i + 1); no.mesh.position.set(PODIUM + dx, h * 0.5 - 0.04, 2.82); g.add(no.mesh); podium.push(no.mesh);
  }

  const FACE = -Math.PI / 2;
  F.person([PODIUM, 1.78, 1.8], FACE - 0.3, { coat: people.red, scarf: people.cream, skin: "#e2aa84", cap: people.yellow, pose: "up" });
  F.person([PODIUM - 2.05, 1.23, 1.8], FACE - 0.2, { size: 0.92, coat: people.blue, scarf: people.yellow, skin: "#6a5138" });
  F.person([-3.6, 0, 12], 0, { size: 0.95, coat: people.orange, scarf: people.cream, skin: "#a66f4c", cap: people.red, to: [15.4, 0, 12] });
  F.person([-1.4, 0, 13.4], 0, { size: 0.95, coat: people.green, scarf: people.yellow, skin: "#e2aa84", cap: people.blue, to: [17.6, 0, 13.4] });
  F.person([-10.6, 0, 3.2], FACE + 0.7, { coat: people.yellow, scarf: people.red, skin: "#6a5138", cap: people.night, pose: "up" });
  F.sheep([-6, 0, -4.6], 0.4, { size: 0.95 }); F.sheep([17.4, 0, 6.4], FACE - 0.9); F.sheep([4.8, 0, -4.8], FACE - 0.7, { size: 0.9 });

  // ---------- 旗子：每組一面，加一組就多長一面 ----------
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.bezierCurveTo(0.55, 0.22, 1.15, -0.16, 1.85, 0.06); shape.lineTo(1.78, -1.12); shape.bezierCurveTo(1.1, -1.3, 0.6, -0.92, 0, -1.14); shape.closePath();
  const plain = { top: "#ffffff", right: "#e3dbd6", tint: 1 }, set = (geo, mat) => { const im = K.C.inst(geo, mat, MAX_TEAMS, g, true); im.frustumCulled = false; return im; };
  const tinted = K.C.mat("#ffffff", plain);
  const poles = set(new THREE.CylinderGeometry(0.085, 0.11, 3.5, 8).translate(0, 1.75, 0), tinted), knobs = set(new THREE.SphereGeometry(0.2, 10, 8).translate(0, 3.6, 0), tinted);
  const cloths = set(new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false, curveSegments: 8 }).translate(0.06, 3.4, -0.035), tinted);
  const color = new THREE.Color(), iron = new THREE.Color(K.tone(IRON)), yellow = new THREE.Color(K.tone(GOLD));
  const flags = Array.from({ length: MAX_TEAMS }, (_, i) => { poles.setColorAt(i, iron); knobs.setColorAt(i, yellow); cloths.setColorAt(i, color.set(flagColor(i))); return { x: 0, z: 8, size: 1, grow: 0 }; });
  const node = new THREE.Object3D();
  let count = 0, spots = [];
  function drawFlags(t, dt) {
    flags.forEach((f, i) => {
      const spot = spots[i], k = still ? 1 : 1 - Math.exp(-dt * 9);
      if (spot && f.grow > 0) { f.x += (spot.x - f.x) * k; f.z += (spot.z - f.z) * k; f.size += (spot.size - f.size) * k; } else if (spot) Object.assign(f, spot);
      f.grow = still ? (spot ? 1 : 0) : clamp(f.grow + (dt / 0.42) * (spot ? 1 : -1.6));
      const s = f.size * outBack(f.grow);
      node.position.set(f.x, 0, f.z); node.scale.set(f.size * Math.min(1, f.grow * 3), Math.max(0, s), f.size * Math.min(1, f.grow * 3)); node.rotation.set(0, 0, 0); node.updateMatrix();
      poles.setMatrixAt(i, node.matrix); knobs.setMatrixAt(i, node.matrix);
      node.rotation.y = still ? 0.2 : 0.2 + Math.sin(t * 2.6 - f.x * 0.35 + f.z) * 0.24; node.updateMatrix(); cloths.setMatrixAt(i, node.matrix);
    });
    for (const im of [poles, knobs, cloths]) im.instanceMatrix.needsUpdate = true;
  }

  // ---------- 翻頁：加分往後翻，扣分翻回來 ----------
  const score = [12, 9];
  let live = false, turn = 0, wait = 1.6;
  const digitsOf = () => score.flatMap((v) => [Math.floor(v / 10) % 10, v % 10]);
  digitsOf().forEach((v, i) => { const s = slots[i]; s.value = v; s.under.write(v); s.over.write(v); });
  function show(next) {
    const back = next.map((v, i) => v < score[i]);
    score.splice(0, 2, ...next);
    digitsOf().forEach((v, i) => {
      const s = slots[i];
      if (v === s.value) return;
      s.value = v;
      if (still) { s.under.write(v); s.over.write(v); return; }
      // 連按時還在翻：把等一下會露出來的那一面換成最新的，不從頭再翻
      if (s.at < 1) { (s.back ? s.over : s.under).write(v); return; }
      s.back = back[i >> 1]; s.at = 0; (s.back ? s.over : s.under).write(v);
      if (s.back) s.page.rotation.x = OVER;
    });
  }
  /** 往前翻 dt 秒；回傳還有沒有頁在動 */
  function drawPages(dt) {
    if (!live && (wait -= dt) <= 0) {
      wait = EVERY; turn = 1 - turn;
      show(score.map((v, i) => (i === turn ? (v + 1) % 100 : v)));
    }
    let busy = false;
    for (const s of slots) {
      if (s.at >= 1) continue;
      busy = true; s.at = Math.min(1, s.at + dt / FLIP);
      const k = s.at * s.at * (3 - 2 * s.at);
      s.page.rotation.x = OVER * (s.back ? 1 - k : k);
      // 翻到背後的那頁看不到了，回到前面換成新的數字；翻回來的蓋住底下那頁
      if (s.at >= 1) { s.over.write(s.value); s.under.write(s.value); s.page.rotation.x = 0; }
    }
    return busy;
  }

  const foot = BOARD.y - BOARD.h / 2, half = (key, x, w, y0, y1, z) => ({ key, box: { min: { x: x - w / 2, y: y0, z: z - 0.1 }, max: { x: x + w / 2, y: y1, z } } });
  /** 兩隊 PK 時點得到的左右兩半，和寫隊名的底座 */
  const sides = [-1, 1].flatMap((s, i) => [half(`side${i}`, s * 4.25, 7.9, foot - 1.4, top + 0.1, 0.4), half(`name${i}`, s * 4.23, 7.7, foot - 1.32, foot - 0.18, 0.42)]);

  return {
    moving: [...slots.flatMap((s) => [s.page, s.under.mesh]), ...podium],
    shots: {
      setup: { f: [2.7, 5.4, 4], w: 29, h: 21, el: 17, az: 13, sway: 5 },
      play: { f: [0, 8.1, 0], w: 19, h: 10.6, el: 7, tall: { w: 19, h: 10.6, el: 17 } },
    },
    set(next) {
      count = next.count; spots = plant(count); live = !!next.scores;
      if (live) show(next.scores);
      if (still) drawFlags(0, 0);
      redraw();
    },
    spots: () => (live ? sides : []),
    tick(t, dt) {
      if (still) return false;
      const flipping = drawPages(dt), waving = flags.some((f) => f.grow > 0) || count > 0;
      if (waving) drawFlags(t, dt);
      return flipping || waving;
    },
  };
}
