// 爬格子的彈珠台：彈珠先在最左邊的管子排隊，拉彈簧把彈珠打上去，沿最上面的橫管走到自己的名字，再從透明的彎管滾到底。
// 管子怎麼接、彈珠怎麼動在 lib/ladder/tubes.ts，這裡只把它畫出來。
import * as THREE from "three";
import { ballOf, colorOf } from "@/lib/ladder/colors";
import { buildLadder, MAX_PLAYERS as MAX } from "@/lib/ladder/game";
import { along, BALL, createMarbles, LAUNCHER, layTubes, MAGAZINE, shuffleUp, TUBE } from "@/lib/ladder/tubes";
import { textPlane } from "./models";

const COLORS = Array.from({ length: MAX }, (_, i) => new THREE.Color(colorOf(i))), BODIES = COLORS.map((_, i) => new THREE.Color(ballOf(i).body)), BANDS = COLORS.map((_, i) => new THREE.Color(ballOf(i).band));
/** 管子中線離背板多遠；整台在島上最寬多少，再寬就等比縮小，鏡頭靠近一點看起來還是一樣大 */
const FACE = 0.85, WIDE = 17;
/** 超過這麼多人就不一次看整台，鏡頭跟著彈珠走。近看時至少框這麼大；設定畫面最多擺這麼多條 */
const CLOSE = 7, NEAR = { w: 8, h: 9.5 }, SAMPLE = 7;
/** 鏡頭跟得多緊；最後一顆到底後停多久才回發射器（毫秒） */
const FOLLOW = 4, LINGER = 900;

const SIDES = 18, RED = "#e2583a", YELLOW = "#f2b632", CREAM = "#fff3dc", NAVY = "#3b4560", PANEL = "#8fbfe0", WOOD = "#c98d52", PLANK = "#e9bd7f", INK = "#4a2c1a";
/** 管子底部離地多高、木牌中心在管子底下多遠 */
const FOOT = 2.5, SIGN = 1.02;
/** 彈簧最多壓多少；自動發射時拉多久、一起發射時每顆隔多久（毫秒） */
const STROKE = 0.65, DRAW_MS = 420, VOLLEY_MS = 110, DEMO_MS = 260, FLIP_MS = 420;
const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** 管子的玻璃，跟扭蛋機的罩子同一種：中間透、邊緣白，左上一道反光 */
function glass() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: "varying vec3 vN, vV; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader: `varying vec3 vN, vV;
      void main(){
        vec3 n = normalize(vN); float rim = 1.0 - abs(dot(n, normalize(vV)));
        float edge = smoothstep(0.42, 0.8, rim), shine = smoothstep(0.9, 0.93, dot(n, normalize(vec3(-0.46, 0.42, 0.78))));
        gl_FragColor = vec4(mix(vec3(0.91, 0.97, 1.0), vec3(1.0), max(edge, shine)), max(0.24 + 0.56 * edge, shine * 0.85));
        #include <colorspace_fragment>
      }`,
  });
}

/** 所有管子合成一個幾何：每條中線一圈一圈長出去 */
function tubeGeometry(lines, wide) {
  // 接在橫管上的細一點點，接頭那段才會整個藏進橫管裡
  const full = lines[lines.length - 1];
  const rings = lines.reduce((n, l) => n + l.length, 0);
  const pos = new Float32Array(rings * SIDES * 3), nor = new Float32Array(rings * SIDES * 3), index = new Uint32Array((rings - lines.length) * SIDES * 6);
  let o = 0, k = 0;
  // 每條再差一點點，交會的地方兩層玻璃才不會搶著畫、閃出雜點
  lines.forEach((line, nth) => line.forEach(([x, y], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, sx = -(b[1] - a[1]) / l, sy = (b[0] - a[0]) / l, base = o / 3, radius = wide * (line === full ? 1 : 0.985 - nth * 0.001);
    for (let s = 0; s < SIDES; s++, o += 3) {
      const t = (s / SIDES) * Math.PI * 2, c = Math.cos(t), d = Math.sin(t);
      nor[o] = sx * c; nor[o + 1] = sy * c; nor[o + 2] = d; pos[o] = x + sx * c * radius; pos[o + 1] = y + sy * c * radius; pos[o + 2] = d * radius;
      if (i) { const n = (s + 1) % SIDES, p = base - SIDES; index[k++] = p + s; index[k++] = p + n; index[k++] = base + s; index[k++] = base + s; index[k++] = p + n; index[k++] = base + n; }
    }
  }));
  return new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3)).setAttribute("normal", new THREE.BufferAttribute(nor, 3)).setIndex(new THREE.BufferAttribute(index, 1));
}

/** 彈簧拉桿：籠子裡一條彈簧，往下拉底下的球頭就壓緊 */
function plunger(K, parent) {
  const { cyl, mesh, m } = K, root = new THREE.Group(), rod = new THREE.Group(); parent.add(root); root.add(rod);
  cyl(0.62, 0.62, 0.34, RED, root, 0, 1.05, 0, 32); cyl(0.62, 0.62, 0.34, RED, root, 0, 2.75, 0, 32); cyl(0.36, 0.6, 0.26, YELLOW, root, 0, 3.05, 0, 32);
  for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + ((i + 0.5) / 5) * Math.PI * 2; cyl(0.055, 0.055, 1.5, CREAM, root, Math.cos(a) * 0.53, 1.9, Math.sin(a) * 0.53, 10); }
  cyl(0.1, 0.1, 2.1, CREAM, rod, 0, 1.5, 0, 14); cyl(0.42, 0.42, 0.16, CREAM, rod, 0, 2.5, 0, 28); cyl(0.2, 0.2, 0.12, NAVY, rod, 0, 0.72, 0, 20); mesh(new THREE.SphereGeometry(0.4, 28, 20), m(YELLOW), rod, 0, 0.36, 0);
  const turns = 6, high = 1.2, points = Array.from({ length: turns * 16 + 1 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 0.32, (i / (turns * 16)) * high, Math.sin(a) * 0.32); });
  const spring = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), turns * 20, 0.06, 8), m(YELLOW), root, 0, 1.22, 0);
  return { root, pull: (k) => { rod.position.y = -STROKE * k; spring.scale.y = 1 - (STROKE * k) / high; } };
}

export function ladderTubes(K, g, ready) {
  const { m, mesh, C } = K, root = new THREE.Group(); g.add(root);
  const frame = mesh(new THREE.BufferGeometry(), m(RED), root), board = mesh(new THREE.BufferGeometry(), m(PANEL, { top: PANEL, right: PANEL }), root), stand = mesh(new THREE.BufferGeometry(), m(NAVY), root), lever = plunger(K, root);
  // 先只寫深度再上色：只留最前面那層玻璃，兩條管子交會的地方才是通的，看不到裡面的管壁
  const veil = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })), tubes = new THREE.Mesh(veil.geometry, glass());
  for (const [o, order] of [[veil, 1], [tubes, 2]]) { o.renderOrder = order; o.frustumCulled = false; o.position.z = FACE; root.add(o); }
  const collars = C.inst(new THREE.CylinderGeometry(1.2, 1.2, 0.7, 28, 1), m(YELLOW), MAX, root); collars.frustumCulled = false;
  const balls = C.inst(new THREE.SphereGeometry(1, 28, 20), C.mat("#ffffff", { top: "#ffffff", right: "#dcd8e4", tint: 1 }), MAX, root, true), bands = C.inst(new THREE.SphereGeometry(1.015, 28, 4, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.16), C.mat("#ffffff", { top: "#ffffff", right: "#dcd8e4", tint: 1 }), MAX, root, true);
  balls.frustumCulled = bands.frustumCulled = bands.castShadow = false;
  const trails = Array.from({ length: MAX }, () => { const o = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); o.frustumCulled = false; root.add(o); return o; });
  const mm = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), axis = new THREE.Vector3(), size = new THREE.Vector3(), pale = new THREE.Color(PANEL);
  // 木牌用兩條繩子掛在管口底下
  const signs = [[C.slab(1.84, 1.1, 0.16, 0.16).rotateX(Math.PI / 2), WOOD], [C.slab(1.68, 0.94, 0.1, 0.1).rotateX(Math.PI / 2), PLANK], [new THREE.CylinderGeometry(0.035, 0.035, 0.6, 8), CREAM], [new THREE.CylinderGeometry(0.035, 0.035, 0.6, 8), CREAM]].map(([geo, color]) => { const o = C.inst(geo, m(color), MAX, root); o.frustumCulled = o.receiveShadow = false; return o; }), words = [];
  const funnel = mesh(new THREE.CylinderGeometry(TUBE * 1.6, TUBE * 1.12, 0.42, 28, 1, true), m(YELLOW, { side: THREE.DoubleSide }), root);
  // 鏡頭：box 是整台的範圍（還沒縮小的座標），cam 是現在框的範圍，seen 是最後一次有彈珠在動的時間與框的地方
  let box = null, cam = null, seen = { at: -1e9, x: 0, y: 0, w: 0, h: 0 };
  let course = null, run = null, key = "", last = 0, spins = [], demo = { n: 0, ladder: null, at: 0, off: false };
  // hand 是手拉了幾成；shot 是上一次放開的時間與力道；queue 是等著發射的人；auto 是機器自己拉的起點；loaded 是下一顆推上來的時間
  let hand = 0, shot = { at: -1e9, power: 0, spare: false }, queue = [], auto = null, loaded = -1e9;
  // 排隊的彈珠（照編號），null 是還沒進管子；fresh 是這張格子剛擺好
  let waiting = [], fresh = true;
  // 每塊木牌現在寫什麼、什麼時候開始翻
  let faces = [];

  function build(ladder) {
    const Y = FOOT;
    course = layTubes(ladder, Y);
    const { routes, width: W, height: H } = course, swap = (o, geo) => { o.geometry.dispose(); o.geometry = geo; }, plate = (w, h, d, r) => C.slab(w, h, d, r).rotateX(Math.PI / 2);
    const left = LAUNCHER.x + MAGAZINE + 1.05, right = 0.4, under = 1.75, wide = W + left + right, high = H + under + 0.7, mid = (right - left) / 2, level = Y + (H + 0.7 - under) / 2, k = Math.min(1, WIDE / (wide + 0.9));
    box = { x: mid, y: level, w: wide + 1.4, h: high + 1.6, k, lever: [-W / 2 - LAUNCHER.x, Y] }; root.scale.setScalar(k);
    swap(frame, plate(wide + 0.9, high + 0.9, 0.9, 1)); frame.position.set(mid, level, -0.75);
    swap(board, plate(wide, high, 0.06, 0.65)); board.position.set(mid, level, 0.12);
    swap(stand, K.slab(wide + 1.6, 3, 0.6, 0.7)); stand.position.set(mid, 0, 0);
    lever.root.position.set(-W / 2 - LAUNCHER.x, Y, FACE);
    { const [x, y] = course.magazine.points[0]; funnel.position.set(x, y + 0.16, FACE); }
    for (let i = 0; i < Math.max(routes.length, words.length); i++) {
      if (words[i]) words[i].plane.visible = i < routes.length;
      if (i >= routes.length) continue;
      const x = -W / 2 + (i + 0.5) * (W / routes.length); words[i] ??= (() => { const t = textPlane(1.6, 0.88, ready); root.add(t.plane); return t; })();
      [-0.5, 0.5].forEach((dx, n) => signs[2 + n].setMatrixAt(i, mm.makeTranslation(x + dx, Y - 0.3, FACE)));
    }
    for (const o of signs) { o.count = routes.length; o.instanceMatrix.needsUpdate = true; }
    // 發射管與橫管大家共用，只畫最右邊那條完整的，其他從自己的彎頭開始
    const from = (r) => Math.floor((r.feed / r.length) * (r.points.length - 1));
    swap(veil, tubeGeometry([course.magazine.points, ...routes.map((r, i) => (i === routes.length - 1 ? r.points : r.points.slice(from(r))))], TUBE)); tubes.geometry = veil.geometry;
    routes.forEach(({ points }, i) => { const [x, y] = points[points.length - 1]; collars.setMatrixAt(i, mm.compose(at.set(x, y, FACE), q.identity(), size.setScalar(TUBE))); });
    collars.count = routes.length; collars.instanceMatrix.needsUpdate = true;
    routes.forEach(({ points }, player) => {
      const w = TUBE * 0.5, strip = new Float32Array(points.length * 6), index = [];
      points.forEach(([x, y], i) => {
        const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * w, ny = ((b[0] - a[0]) / l) * w;
        strip.set([x + nx, y + ny, 0, x - nx, y - ny, 0], i * 6); if (i) index.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
      });
      swap(trails[player], new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(strip, 3)).setIndex(index));
    });
    trails.forEach((o, i) => { o.visible = i < routes.length; });
    run = createMarbles(course); balls.count = bands.count = routes.length; faces = [];
  }

  /** 木牌寫上結果，還沒打開的是「？」；換字時翻一圈，側面朝前那一刻才換。回傳還有沒有在翻 */
  function hang(labels, now, still) {
    let flipping = false;
    course.routes.forEach((_, i) => {
      const text = labels?.[i]?.replace(/\s/g, "") ?? "？", face = (faces[i] ??= { text, at: -1e9, set: false });
      if (face.text !== text) Object.assign(face, { text, at: still ? -1e9 : now, set: false });
      const k = Math.min(1, (now - face.at) / FLIP_MS); if (face.set && k === 1 && face.flat) return;
      if (k >= 0.5 && !face.set) { words[i].write(text, INK, 150); face.set = true; }
      face.flat = k === 1; if (k < 1) flipping = true;
      const e = k * k * (3 - 2 * k), x = -course.width / 2 + (i + 0.5) * (course.width / course.routes.length); q.setFromAxisAngle(axis.set(1, 0, 0), (e < 0.5 ? e : e - 1) * Math.PI);
      const put = (dz) => at.set(0, 0, dz).applyQuaternion(q).add(size.set(x, FOOT - SIGN, FACE));
      put(0.3); words[i].plane.position.copy(at); words[i].plane.quaternion.copy(q);
      [0, 0.14].forEach((dz, n) => { put(dz); signs[n].setMatrixAt(i, mm.compose(at, q, size.setScalar(1))); signs[n].instanceMatrix.needsUpdate = true; });
    });
    return flipping;
  }

  /** count 顆已經進管子：新來的從入口掉下去，前面走了後面就往前滾。snap 直接排好。回傳還有沒有在動 */
  function line(count, dt, snap) {
    if (fresh) snap = true; fresh = false;
    const { magazine } = course, idle = [];
    run.marbles.forEach((b, i) => { if (b.moving || b.done || i >= count) waiting[i] = null; else idle.push((waiting[i] ??= { d: magazine.length, v: 3 })); });
    if (!snap) return shuffleUp(magazine, idle, dt);
    for (let i = 0; i < 300 && shuffleUp(magazine, idle, 1 / 30); i++);
    return false;
  }

  /** 照順序發射 started 裡還沒出發的人；手剛放開就用手的力道，不然機器自己拉。回傳彈簧還有沒有在動 */
  function launch(started, now) {
    const here = (p) => run.marbles[p] && !run.marbles[p].moving && !run.marbles[p].done;
    queue = queue.filter((p) => started.includes(p) && here(p));
    // 管子裡怎麼排就怎麼出去
    queue.push(...started.filter((p) => here(p) && !queue.includes(p))); queue.sort((a, b) => a - b);
    const fire = (power) => { run.release(queue.shift(), power); auto = null; loaded = now; };
    let pull = hand; const set = queue.length > 0 && waiting[queue[0]]?.d === 0;
    if (queue.length) {
      if (set && shot.spare && now - shot.at < 400) { shot.spare = false; fire(shot.power); }
      else {
        auto ??= { at: now, ms: now - loaded < 300 ? VOLLEY_MS : DRAW_MS, far: now - loaded < 300 ? 0.45 : 1 };
        const k = Math.min(1, (now - auto.at) / auto.ms); pull = auto.far * (1 - (1 - k) ** 2);
        if (k === 1 && set) { shot = { at: now, power: pull, spare: false }; fire(0.8); }
      }
    } else auto = null;
    // 放開後彈回去，抖幾下才停
    const t = (now - shot.at) / 1000, ringing = t < 0.7; if (!auto && !hand) pull = ringing ? shot.power * Math.exp(-t * 8) * Math.cos(t * 42) : 0;
    lever.pull(Math.max(-0.2, pull));
    return ringing || queue.length > 0 || now - loaded < 300;
  }

  function place(focus, now) {
    const { routes } = course, r = BALL, { magazine } = course;
    // 拉太輕打不上去，跳一下又掉回來
    const hop = shot.spare ? (now - shot.at) / 1000 : 1, up = hop < 0.4 ? shot.power * 5 * hop * (1 - hop / 0.4) : 0;
    run.marbles.forEach((marble, player) => {
      const route = routes[player], wait = waiting[player], idle = !marble.moving && !marble.done, here = wait ? along(magazine, magazine.length - wait.d) : along(route, marble.s), hue = COLORS[player], spin = (spins[player] ??= { q: new THREE.Quaternion().setFromAxisAngle(axis.set(0.3, 0.2, 0.9).normalize(), player * 1.7 + 0.5), x: here.x, y: here.y });
      const show = idle && !wait ? 0 : 1, home = wait ? 0 : Math.max(0, 1 - marble.s);
      const x = here.x - here.ty * marble.u, y = Math.max(course.routes[0].points.at(-1)[1] + TUBE * 0.35 + r, here.y + here.tx * marble.u + home * r + (wait?.d === 0 ? up : 0)), z = FACE;
      const mx = x - spin.x, my = y - spin.y, moved = Math.hypot(mx, my); if (moved > 1e-4 && moved < 2) spin.q.premultiply(q.setFromAxisAngle(axis.set(-my / moved, mx / moved, 0), moved / r)); spin.x = x; spin.y = y;
      mm.compose(at.set(x, y, z), spin.q, size.setScalar(r * show)); balls.setMatrixAt(player, mm); bands.setMatrixAt(player, mm); balls.setColorAt(player, BODIES[player]); bands.setColorAt(player, BANDS[player]);
      const trail = trails[player], part = (s) => Math.floor((s / route.length) * (route.points.length - 1)), head = part(route.feed + TUBE * 2.6);
      trail.geometry.setDrawRange(head * 6, Math.max(0, part(marble.s) - head) * 6); trail.position.z = FACE - TUBE * (player === focus ? 0.72 : 0.9 - (player / MAX) * 0.15);
      trail.material.color.copy(hue); if (focus !== null && player !== focus) trail.material.color.lerp(pale, 0.55);
    });
    balls.instanceMatrix.needsUpdate = bands.instanceMatrix.needsUpdate = balls.instanceColor.needsUpdate = bands.instanceColor.needsUpdate = true;
  }

  function shape(ladder) {
    const next = `${ladder.columns}|${ladder.rows.map((row) => row.join()).join(";")}`;
    if (next === key) return;
    build(ladder); key = next; spins = []; waiting = []; fresh = true; queue = []; auto = null;
  }

  /**
   * 這一刻該框哪裡。人少就一直看整台；人多時彈珠還在進管子、或全部到底了看整台，等發射時看發射器，有彈珠在動就把動的全框進來：
   * 一顆是特寫，一起發射會自己拉遠，剩最後幾顆又靠近。回傳鏡頭還有沒有在動
   */
  function film(ready, aspect, dt, now, still) {
    const all = { x: box.x, y: box.y, w: box.w, h: box.h }, fit = (o) => { const h = Math.max(o.h, o.w / aspect); return { x: o.x, y: o.y, h, w: h * aspect }; };
    const whole = fit(all), tiny = whole.h > NEAR.h * 1.9 || course.routes.length > CLOSE, near = fit(NEAR), live = run.marbles.flatMap((b, i) => (b.moving ? [[b, i]] : []));
    let want = whole;
    if (tiny && ready && !run.marbles.every((b) => b.done)) {
      const [lx, ly] = box.lever, spots = live.map(([b, i]) => { const p = along(course.routes[i], b.s); return [p.x + (p.tx * b.vs) / FOLLOW, p.y + (p.ty * b.vs) / FOLLOW]; });
      if (spots.length && queue.length) spots.push([lx, ly + 2]);
      if (spots.length) {
        const xs = spots.map((p) => p[0]), ys = spots.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        seen = { at: now, x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0 + 5, h: y1 - y0 + 5 };
      }
      want = fit(now - seen.at < LINGER ? { ...seen, w: Math.max(seen.w, NEAR.w), h: Math.max(seen.h, NEAR.h) } : { x: lx, y: ly + 3, ...NEAR });
      if (want.h > whole.h) want = { ...whole };
      // 不拍到機器外面；這個方向比機器還寬就置中
      for (const [c, d] of [["x", "w"], ["y", "h"]]) { const spare = (all[d] - want[d]) / 2; want[c] = spare > 0 ? Math.max(all[c] - spare, Math.min(all[c] + spare, want[c])) : all[c]; }
      if (near.h > whole.h) want = whole;
    }
    const k = still || !cam ? 1 : 1 - Math.exp(-dt * FOLLOW), slow = still || !cam ? 1 : 1 - Math.exp(-dt * 2.6);
    cam ??= { ...want }; cam.x += (want.x - cam.x) * k; cam.y += (want.y - cam.y) * k; cam.h += (want.h - cam.h) * slow; cam.w = cam.h * aspect;
    // LINGER 到了要回發射器，期間也不能停
    return now - seen.at < LINGER + 100 || Math.abs(want.x - cam.x) + Math.abs(want.y - cam.y) + Math.abs(want.h - cam.h) > 0.01;
  }
  const advance = (now) => { const landed = run.advance(Math.min(0.1, Math.max(0, (now - last) / 1000))); last = now; return landed; };

  return {
    moving: [root],
    /** 匯出給自己的引擎：每局重蓋的部分在 worker 裡做，不匯出 */
    exports: () => ({ skip: [root] }),
    /** 手拉了幾成；變成 0 就是放開 */
    pull(k, now) { if (!k && hand) shot = { at: now, power: hand, spare: true }; hand = k; },
    /** 遊戲中：started 要發射的、done 已經揭曉的。回傳還有沒有在動、這次誰到底 */
    play({ ladder, labels, loaded: count, started, done, focus }, aspect, now, still) {
      if (!demo.off) { cam = null; seen.at = -1e9; }
      shape(ladder); demo.off = true;
      const landed = [], dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      for (const p of done) if (!run.marbles[p]?.done) run.finish(p);
      if (still) for (const p of started) if (run.marbles[p] && !run.marbles[p].done) { run.finish(p); landed.push(p); }
      const rolling = line(count, dt, still), ringing = launch(started, now); landed.push(...advance(now)); place(focus, now);
      const flipping = hang(labels, now, still), panning = film(count >= run.marbles.length, aspect, dt, now, still);
      return { busy: ringing || rolling || flipping || panning || run.marbles.some((s) => s.moving), landed };
    },
    /** 鏡頭要框的範圍（台座的座標） */
    get frame() { const { k } = box; return { x: cam.x * k, y: cam.y * k, z: FACE * k, w: cam.w * k, h: cam.h * k }; },
    /** 拉桿的左下與右上（世界座標） */
    lever: () => [[-0.75, -0.45], [0.75, LAUNCHER.y + 0.4]].map(([x, y]) => root.localToWorld(new THREE.Vector3(box.lever[0] + x, box.lever[1] + y, FACE))),
    /** 排隊管子的入口與一顆彈珠的寬度（世界座標），畫面上的彈珠飛到這裡 */
    mouth: () => { const [x, y] = course.magazine.points[0]; return [0, BALL].map((dx) => root.localToWorld(new THREE.Vector3(x + dx, y + 0.35, FACE))); },
    /** 還沒開始：幾個人就幾條管子，太多只擺前幾條；now 給了就一顆一顆發射示範 */
    demo(people, now) {
      const n = Math.max(2, Math.min(SAMPLE, people)); if (n !== demo.n) demo = { n, ladder: buildLadder(n, random(41 + n)), at: 0, off: true, all: Array.from({ length: n }, (_, i) => i) };
      if (demo.off) { key = ""; demo.off = false; demo.at = now ?? 0; hand = 0; }
      shape(demo.ladder); hang(null, now ?? 0, true);
      if (now !== undefined) {
        const t = now - demo.at - 500, dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
        line(Math.max(0, Math.min(n, Math.ceil(t / DEMO_MS))), dt, false); launch(t > n * DEMO_MS + 900 ? demo.all : [], now); advance(now);
        if (run.marbles.every((s) => s.done)) { demo.rest ??= now; if (now - demo.rest > 1500) { demo.rest = undefined; demo.off = true; } }
      } else line(n, 0, true);
      place(null, now ?? 1e9);
    },
  };
}
