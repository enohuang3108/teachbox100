// 找零：市集小鋪隔壁那一攤的收銀台。我們站在櫃台裡面，客人在對面；售價在收銀機螢幕上，
// 客人的錢擺在藍色小盤，要找的錢放進木盤。攤子借 components/shop/stall.js，牆拆掉換成柱子，看出去是街景。
import * as THREE from "three";
import { label, moneyTray } from "@/components/shop/props";
import { COUNTER, EAVE, LIFT, buildStall } from "@/components/shop/stall";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";
import { TRAY } from "@/lib/coin/boards";
import { BRAND } from "@/lib/design-tokens";
import { createFlights } from "./flights";
import { moneyMint, packMoney } from "./money3d";

const RED = "#e2583a", CREAM = "#fff3dc", GOLD = "#f2c14e", IRON = "#3b4560", TIMBER = "#a8744c", WOOD = "#b98255", BLUE = "#4a86c9", LEAF = "#57ad7b";
const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** 木盤的外框比放錢的地方大一圈 */
const rim = ([w, d]) => ({ w: w + 0.95, long: d + 0.95 });
/** 直的螢幕：收銀機與客人的錢在後排，找零盤架在櫃台前面 */
const FORM = {
  wide: { till: [-6, 3.1, 1], paid: { w: 4.7, long: 3.7, lean: 0.66, at: [-0.75, COUNTER, 5.4] }, tray: { ...rim(TRAY.wide.area), lean: 0.66, at: [5.3, COUNTER, 5.45] }, tag: { w: 3.7, h: 0.86 }, lift: -0.22 },
  tall: { till: [-3.15, 3, 0.9], paid: { w: 5, long: 3.8, lean: 0.55, at: [2.9, COUNTER, 5.3] }, tray: { ...rim(TRAY.tall.area), lean: 0.62, at: [0, 1, 11.5] }, tag: { w: 4.6, h: 1.1 }, lift: 1 },
};
const PLAY = {
  wide: { f: [0, 5.4, 2.6], w: 18.6, h: 7.9, el: 19, az: 0 },
  tall: { f: [0, 3.7, 5.1], w: 11.4, h: 14.2, el: 36, az: 0 },
};

/** 收銀機的螢幕：小字「售價」、大字金額 */
function screen(w, h, picture, redraw) {
  const canvas = document.createElement("canvas"); canvas.width = 720; canvas.height = Math.round((720 * h) / w);
  const c = canvas.getContext("2d"), map = new THREE.CanvasTexture(canvas), W = canvas.width, H = canvas.height; map.anisotropy = 8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), picture(map)); mesh.receiveShadow = true;
  let now = null;
  const font = (px) => { c.font = `900 ${px}px ${CANVAS_FAMILY}`; };
  const draw = () => {
    c.fillStyle = "#e9f3e2"; c.fillRect(0, 0, W, H); c.fillStyle = BRAND.ink; c.textBaseline = "alphabetic";
    const digits = String(now); let size = H * 0.86, wide;
    do { size *= 0.96; font(size); wide = c.measureText(digits).width; font(size * 0.46); wide += c.measureText("元").width + size * 0.1; } while (wide > W * 0.62);
    // 「售價」直排在左邊，數字靠右
    font(H * 0.25); c.textAlign = "center"; c.fillText("售", W * 0.12, H * 0.44); c.fillText("價", W * 0.12, H * 0.74);
    c.textAlign = "left"; const x = W * 0.24 + (W * 0.7 - wide) / 2, y = H / 2 + size * 0.36; font(size); c.fillText(digits, x, y); const next = x + c.measureText(digits).width + size * 0.1; font(size * 0.46); c.fillText("元", next, y);
    map.needsUpdate = true;
  };
  return { mesh, write(value) { if (value === now) return; now = value; draw(); loadCanvasFont("900 60px", "0123456789售價元").then(() => { if (now === value) { draw(); redraw(); } }, () => {}); } };
}

/** 收銀機：正面朝 +z，原點在底部中央。drawer 是會彈出來的抽屜 */
function register(K, display) {
  const g = new THREE.Group(), drawer = new THREE.Group(), body = new THREE.Group(), { m, mesh, box, rbox, cyl } = K, gold = m(GOLD);
  g.add(body, drawer);
  const side = (pts, w, mat, to = body) => { const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath(); return mesh(new THREE.ExtrudeGeometry(s, { depth: w - 0.2, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2 }).rotateY(-Math.PI / 2).translate((w - 0.2) / 2, 0, 0), mat, to); };
  // 底座是抽屜櫃，上面是斜的鍵盤
  rbox(5.2, 1.3, 3.5, 0.14, "#3f6fc4", body, 0, 0.75, -0.1); rbox(5.5, 0.2, 3.7, 0.08, IRON, body, 0, 0.1, -0.1); rbox(5.4, 0.18, 3.6, 0.08, GOLD, body, 0, 1.46, -0.1);
  side([[1.5, 1.55], [1.5, 1.8], [-0.1, 2.75], [-1.7, 2.75], [-1.7, 1.55]], 4.8, m(BLUE));
  const slope = new THREE.Group(); slope.position.set(0, 2.32, 0.76); slope.rotation.x = Math.atan2(0.95, 1.6); body.add(slope);
  rbox(4.2, 0.12, 1.6, 0.05, IRON, slope, 0, 0.04, 0);
  const caps = [CREAM, CREAM, CREAM, GOLD, CREAM, LEAF, CREAM, CREAM, CREAM, GOLD, CREAM, RED, CREAM, CREAM, CREAM, GOLD, CREAM, RED];
  caps.forEach((color, i) => { rbox(0.56, 0.24, 0.4, 0.09, color, slope, ((i % 6) - 2.5) * 0.67, 0.18, (Math.floor(i / 6) - 1) * 0.5); });
  // 螢幕立在後面，微微往後仰
  cyl(0.5, 0.62, 0.7, IRON, body, 0, 3, -1, 18);
  const head = new THREE.Group(); head.position.set(0, 3.2, -0.75); head.rotation.x = -0.16; body.add(head);
  rbox(5, 2.2, 0.6, 0.2, "#3f6fc4", head, 0, 1.05, 0); rbox(4.66, 1.86, 0.2, 0.1, IRON, head, 0, 1.05, 0.26);
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.13, 12, 8), gold, head, s * 2.34, 2.02, 0.32);
  display.mesh.position.set(0, 1.05, 0.38);
  // 頂上的小銅鈴、旁邊吐出來的收據
  const bell = new THREE.Group(); bell.position.set(1.5, 2.14, 0); head.add(bell);
  mesh(new THREE.SphereGeometry(0.44, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), gold, bell, 0, 0.1, 0); cyl(0.52, 0.52, 0.12, IRON, bell, 0, 0.06, 0, 18); mesh(new THREE.SphereGeometry(0.11, 10, 8), m(RED), bell, 0, 0.58, 0);
  const paper = new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, 0.7, 0.05), V(0, 1.15, 0.35), V(0, 1.1, 0.85), V(0, 0.7, 1.05)]), strip = new THREE.Shape(); strip.moveTo(-0.02, -0.5); strip.lineTo(0.02, -0.5); strip.lineTo(0.02, 0.5); strip.lineTo(-0.02, 0.5);
  const receipt = mesh(new THREE.ExtrudeGeometry(strip, { steps: 18, bevelEnabled: false, extrudePath: paper }), m(CREAM), head, -1.4, 2.1, -0.1); receipt.castShadow = false;
  box(1.3, 0.14, 0.5, IRON, head, -1.4, 2.16, -0.1);
  // 側邊的搖桿
  const crank = cyl(0.09, 0.09, 1.5, IRON, body, 2.78, 2.3, -0.4, 8); crank.rotation.x = 0.5; mesh(new THREE.SphereGeometry(0.27, 14, 10), m(RED), body, 2.78, 3, -0.02); const axle = cyl(0.26, 0.26, 0.3, GOLD, body, 2.62, 1.75, -0.75, 14); axle.rotation.z = Math.PI / 2;
  // 抽屜：拉出來看得到一格一格的硬幣槽
  drawer.position.set(0, 0.74, 0); rbox(4.7, 0.86, 0.2, 0.08, BLUE, drawer, 0, 0, 1.7); const knob = rbox(1.5, 0.18, 0.24, 0.08, GOLD, drawer, 0, 0.12, 1.9); knob.castShadow = false; mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 14).rotateX(Math.PI / 2), gold, drawer, 1.8, 0.1, 1.82);
  box(4.5, 0.12, 3, TIMBER, drawer, 0, -0.32, 0.2); for (let i = 0; i <= 5; i++) box(0.1, 0.42, 3, WOOD, drawer, (i / 5 - 0.5) * 4.4, -0.1, 0.2);
  K.bake(head, [bell]); K.bake(bell, []); K.bake(body, [head]); K.bake(drawer, []); head.add(display.mesh);
  return { g, drawer, bell };
}

/** 客人的藍色小盤：跟木盤一樣往後仰，材質不同，一眼分得出是誰的錢 */
function dish(K, { w, long, lean }) {
  const g = new THREE.Group(), face = new THREE.Group(), { m, mesh, slab } = K; g.add(face);
  const leg = new THREE.Shape(), depth = long * Math.cos(lean), rise = long * Math.sin(lean); leg.moveTo(-0.3, 0); leg.lineTo(-depth, 0); leg.lineTo(-depth, rise - 0.1); leg.closePath();
  for (const s of [-1, 1]) mesh(new THREE.ExtrudeGeometry(leg, { depth: 0.3, bevelEnabled: false }).rotateY(-Math.PI / 2), m(IRON), g, s * (w / 2 - 0.7) + 0.15, 0.06, 0);
  face.position.y = 0.16; face.rotation.x = lean;
  mesh(slab(w, long, 0.3, 0.8), m("#3f6fc4"), face, 0, 0, -long / 2);
  const ring = new THREE.Shape(), hole = new THREE.Path(), round = (s, a, b, q) => { s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.quadraticCurveTo(a, -b, a, -b + q); s.lineTo(a, b - q); s.quadraticCurveTo(a, b, a - q, b); s.lineTo(-a + q, b); s.quadraticCurveTo(-a, b, -a, b - q); s.lineTo(-a, -b + q); s.quadraticCurveTo(-a, -b, -a + q, -b); };
  round(ring, w / 2, long / 2, 0.8); round(hole, w / 2 - 0.3, long / 2 - 0.3, 0.55); ring.holes.push(hole);
  mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.22, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1, curveSegments: 8 }).rotateX(-Math.PI / 2), m(BLUE), face, 0, 0.28, -long / 2);
  mesh(slab(w - 0.56, long - 0.56, 0.04, 0.55), m("#bfe6f5", { top: "#bfe6f5" }), face, 0, 0.3, -long / 2);
  K.bake(g, []);
  const top = new THREE.Group(); top.position.set(0, 0.35, -long / 2); top.rotation.x = -Math.PI / 2; face.add(top);
  return { g, top, area: [w - 0.9, long - 0.9] };
}

/** 盤子前緣的小木牌：說這是誰的錢 */
function tag(K, text, { w, h }, [x, y, z], redraw) {
  const g = new THREE.Group(); g.position.set(x, y + h / 2 - 0.3, z + 0.42); g.rotation.x = -0.26;
  K.rbox(w, h, 0.2, 0.09, TIMBER, g, 0, 0, 0); K.rbox(w - 0.18, h - 0.18, 0.1, 0.05, CREAM, g, 0, 0, 0.09);
  for (const s of [-1, 1]) K.cyl(0.07, 0.07, 0.08, GOLD, g, s * (w / 2 - 0.24), 0, 0.15, 10).rotation.x = Math.PI / 2;
  K.bake(g, []);
  const face = label(w - 0.8, h - 0.2, (c, W, H, words) => {
    c.fillStyle = BRAND.ink; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `900 ${Math.min(H * 0.84, W / words.length)}px ${CANVAS_FAMILY}`; c.fillText(words, W / 2, H * 0.53);
  }, redraw, 170);
  face.write(text); face.mesh.position.z = 0.15; g.add(face.mesh);
  return { g, dispose: face.dispose };
}

/** 客人的牛皮紙袋：法國麵包、青蔥和蘋果露出來 */
function bag(K, parent, [x, y, z], turn) {
  const o = new THREE.Group(), { m, mesh, box, cyl } = K; o.position.set(x, y, z); o.rotation.y = turn; o.scale.setScalar(1.3); parent.add(o);
  box(1.7, 2.2, 1.1, "#c58a5f", o, 0, 1.1, 0); for (let i = 0; i < 6; i++) mesh(new THREE.ConeGeometry(0.17, 0.3, 4).rotateY(Math.PI / 4), m("#c58a5f"), o, (i - 2.5) * 0.29, 2.3, 0.44);
  mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20).rotateX(Math.PI / 2), m(RED, { top: RED }), o, 0, 1.2, 0.56);
  for (const [bx, tilt, l] of [[-0.42, 0.16, 1.9], [-0.02, -0.08, 1.5]]) { const loaf = mesh(new THREE.CapsuleGeometry(0.27, l, 5, 12), m("#d99a55", { top: "#e8b06c", right: "#c4823f" }), o, bx, 2.7, -0.1); loaf.rotation.z = tilt; }
  for (let i = 0; i < 3; i++) { const s = cyl(0.07, 0.09, 1.9, i % 2 ? LEAF : "#6fbf88", o, 0.4 + i * 0.14, 2.7, -0.16 + i * 0.12, 7); s.rotation.set(0.1, 0, -0.18 - i * 0.12); }
  mesh(new THREE.SphereGeometry(0.33, 14, 10), m(RED), o, 0.5, 2.36, 0.3);
}

/** set({ price, money: 客人付的面額（換題就是新的陣列）, coins: [{ id, value }], drawer: 抽屜裡有的面額, tall })；spots 有 `coin:<id>` */
export function tillPlace({ K, P, g, F, theme, still, redraw, picture }) {
  const { red, blue } = theme.teams, { people } = theme, { m, mesh, box, cyl } = K;
  const stall = buildStall(K, { ...theme, teams: { ...theme.teams, red: { ...red, roof: blue.roof, roofTop: blue.roofTop, flag: blue.flag } } }, { awning: BLUE });
  const live = new THREE.Group(), posts = new THREE.Group(); g.add(stall.root, live);
  // 沒有後牆：四根柱子、橫樑、後面一道矮欄杆，看得到街上
  stall.frame.visible = false; live.add(posts);
  for (const s of [-1, 1]) {
    for (const z of [4, -3.4]) { cyl(0.36, 0.42, EAVE + 0.4, WOOD, posts, s * 9, EAVE / 2, z, 12).castShadow = false; cyl(0.56, 0.62, 0.7, IRON, posts, s * 9, 0.65, z, 12); }
    box(0.36, 0.4, 7.4, TIMBER, posts, s * 9, EAVE - 0.5, 0.3).castShadow = false; box(0.24, 0.24, 7.2, TIMBER, posts, s * 9, 3.2, 0.3);
    const strut = box(0.24, 2.6, 0.24, TIMBER, posts, s * 8.1, EAVE - 1.3, -3.4); strut.rotation.z = s * 0.78; strut.castShadow = false;
  }
  box(18.4, 0.4, 0.36, TIMBER, posts, 0, EAVE - 0.5, -3.4).castShadow = false;
  K.bake(posts, []);
  // 客人站的木台與招牌燈
  const display = screen(4.4, 1.62, picture, redraw), till = register(K, display); live.add(till.g);
  bag(K, g, [1.45, COUNTER, 1.4], -0.2);
  for (const x of [-4.6, 4.6]) { cyl(0.04, 0.04, 1.4, IRON, posts, x, EAVE - 1.2, -3.2, 6); mesh(new THREE.SphereGeometry(0.5, 16, 12), m("#ffe1a0", { top: "#fff3cf", right: "#ffd27a" }), posts, x, EAVE - 2.3, -3.2); cyl(0.2, 0.5, 0.36, IRON, posts, x, EAVE - 1.85, -3.2, 14); }

  // 付錢的客人在櫃台對面，後面還有兩位在排隊
  const FACE = -Math.PI / 2;
  mesh(new THREE.BoxGeometry(6, 2.7, 1.9), m(TIMBER), g, -0.6, 1.55, -0.5);
  F.person([-0.95, 2.9, -0.3], FACE + 0.06, { size: 1.2, coat: people.orange, scarf: people.cream, skin: "#e2aa84", cap: people.blue });
  F.person([4.4, 0, -10.6], FACE - 0.4, { size: 1.15, coat: people.green, scarf: people.yellow, skin: "#6a5138" });
  F.person([7.2, 0, -11.4], FACE - 0.5, { size: 0.95, coat: people.red, scarf: people.cream, skin: "#a66f4c", cap: people.yellow, pose: "up" });
  F.sheep([-6.4, 0, -7.6], 0.5); F.sheep([13.6, 0, 9.6], FACE - 0.6, { size: 0.95 }); F.sheep([-11.4, 0, 8.2], FACE + 0.7); F.person([-11.6, 0.3, 4.4], -0.5, { size: 1.05, coat: people.yellow, scarf: people.red, skin: "#a66f4c", cap: people.forest });

  const mint = moneyMint({ P, picture, redraw }), flights = createFlights(still), trash = [mint], sets = {};
  const shots = { setup: { f: [0, 7.6, 2], w: 30, h: 21, el: 17, az: 15, sway: 6 }, play: PLAY.wide };
  let form = "", state = null, plates = null, paid = [], ring = 0;
  /** 木盤裡的錢：id → { o, spot } */
  const coins = new Map();

  function build(next) {
    form = next; shots.play = PLAY[form];
    const { till: [x, z, s], paid: a, tray: b, lift } = FORM[form];
    if (!sets[form]) {
      const mine = moneyTray(K, redraw, b), theirs = dish(K, a), table = new THREE.Group();
      mine.g.position.set(...b.at); theirs.g.position.set(...a.at);
      const signs = [tag(K, "客人付的錢", FORM[next].tag, a.at, redraw), tag(K, "要找的錢", FORM[next].tag, b.at, redraw)];
      trash.push(mine, ...signs); table.add(...signs.map((o) => o.g));
      // 直的螢幕：找零盤在櫃台前面，底下一張矮桌
      if (next === "tall") { K.rbox(11.4, 0.4, 4.5, 0.12, "#c58a5f", table, 0, 0.8, 9.2); for (const s of [-1, 1]) for (const z of [7.4, 11]) box(0.5, 1, 0.5, TIMBER, table, s * 5.2, 0.5, z); K.bake(table, signs.map((o) => o.g)); }
      live.add(mine.g, theirs.g, table); sets[form] = { mine, theirs, table };
    }
    for (const [k, o] of Object.entries(sets)) o.mine.g.visible = o.theirs.g.visible = o.table.visible = k === form;
    plates = sets[form]; stall.raise(lift); posts.scale.y = 1 + (LIFT * lift) / EAVE;
    till.g.position.set(x, COUNTER, z); till.g.scale.setScalar(s);
  }

  /** 客人把錢放到藍色小盤 */
  function pay(values, drop) {
    const { top, area } = plates.theirs, spots = packMoney(values, ...area, { max: 0.62 });
    for (const o of paid) { flights.stop(o); o.removeFromParent(); }
    paid = values.map((value, i) => {
      const o = mint.take(value), { x, y, s } = spots[i]; top.add(o);
      if (drop) { o.position.set(x * 0.3, area[1] / 2 + 1.6, 2.6); o.scale.setScalar(s); }
      flights.to(o, { x, y, s }, drop ? 400 : 0, { delay: i * 70, lift: 0.8 });
      return o;
    });
  }

  build("wide");
  return {
    moving: [live, stall.frame, stall.upper], shots,
    set(next) {
      const before = state, want = next.tall ? "tall" : "wide", turned = !before || want !== form; state = next;
      // 客人會拿出 50 到 1000 元，抽屜裡沒有的面額也要先載入
      if (!before) mint.preload([...next.drawer, 500, 1000]);
      if (turned) build(want);
      display.write(next.price);
      if (turned || before.money !== next.money) pay(next.money, !turned);
      const { top } = plates.mine, { area } = TRAY[form], spots = packMoney(next.coins.map((c) => c.value), ...area, TRAY[form]), kept = new Set(next.coins.map((c) => c.id));
      for (const [id, c] of coins) if (!kept.has(id)) { coins.delete(id); flights.to(c.o, { x: c.spot.x, y: c.spot.y - 0.8, z: 2, s: 0.01 }, turned ? 0 : 170, { done: () => c.o.removeFromParent() }); }
      next.coins.forEach(({ id, value }, i) => {
        const spot = spots[i], old = coins.get(id);
        if (old) { if (turned) top.add(old.o); if (turned || old.spot.x !== spot.x || old.spot.y !== spot.y || old.spot.s !== spot.s) flights.to(old.o, spot, turned ? 0 : 200); old.spot = spot; return; }
        const o = mint.take(value); coins.set(id, { o, spot }); top.add(o);
        if (!turned) { o.position.set(spot.x * 0.6, -area[1] / 2 - 1.8, 2.6); o.scale.setScalar(spot.s); }
        flights.to(o, spot, turned ? 0 : 260, { lift: 0.9, spin: value < 100 ? 1 : 0 });
      });
      plates.mine.empty(!next.coins.length);
    },
    spots() {
      return [...coins].map(([id, { o, spot: { w, h, s } }]) => { o.updateWorldMatrix(true, false); const a = w / s / 2, b = (h / s / 2) * 0.9; return { key: `coin:${id}`, box: new THREE.Box3(V(-a, -b, 0), V(a, b, 0.2)).applyMatrix4(o.matrixWorld) }; });
    },
    // 找對了：抽屜叮一聲彈出來
    cheer() { ring = 1; },
    tick(t, dt) {
      const flying = flights.tick(dt);
      stall.flags.forEach((o, i) => { o.rotation.y = -0.25 + Math.sin(t * 2.4 + i) * 0.28; });
      if (ring <= 0) return flying;
      ring = Math.max(0, ring - dt / 2.2);
      const k = 1 - ring; till.drawer.position.z = 1.3 * (k < 0.12 ? k / 0.12 : k > 0.8 ? (1 - k) / 0.2 : 1); till.bell.rotation.z = Math.sin(t * 34) * 0.22 * ring;
      return true;
    },
    dispose() { trash.forEach((o) => o.dispose()); },
  };
}
