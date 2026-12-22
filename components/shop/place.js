// 市集小鋪：付款與購物共用的地方。攤子在 stall.js，櫃台上的東西在 props.js，商品在 products.js，這裡管擺哪裡、怎麼動。
// 座標是 ctx.g 的：地面 y=0、櫃台面 y=2.8、正面朝 +z。
import * as THREE from "three";
import { buildProduct } from "./products";
import { moneyMint, packMoney } from "@/components/coin/money3d";
import { BASKET, CARD, basket, basketSpot, moneyTray, priceCard, priceSign } from "./props";
import { COUNTER, buildStall } from "./stall";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const out = (k) => 1 - (1 - k) ** 3, fall = (k) => k * k;

/** 貨架：一格一格往後疊高的木台。寬版一層五格，直立版兩層（前 2 後 3） */
const STEP = { wide: [{ w: 16, top: 6.7, z: [-2.9, 0.1] }], tall: [{ w: 10.9, top: 6.1, z: [-1.1, 0.5] }, { w: 10.9, top: 10.1, z: [-2.9, -1.1] }] };
/** 付款的直立版只要一層，放低才看得到後面店員的臉 */
const PAY_STEP = 5.5;
/** 斜盤的大小跟著版面 */
const TRAY = {
  pay: { wide: { w: 7.2, long: 4.8, lean: 0.66, at: [4.75, COUNTER, 5.45] }, tall: { w: 10.2, long: 3.9, lean: 0.62, at: [0, COUNTER, 5.45] } },
  buy: { wide: { w: 7.6, long: 3.9, lean: 0.46, at: [4.2, COUNTER, 5.4] }, tall: { w: 5.1, long: 3.7, lean: 0.5, at: [2.7, COUNTER, 5.4] } },
};
const CART = { wide: { at: [-4.2, COUNTER, 3.5], s: 1 }, tall: { at: [-2.7, COUNTER, 3.7], s: 0.68 } };
const HERO = { wide: { at: [-6.3, COUNTER, 3], s: 2 }, tall: { at: [-2.95, PAY_STEP, -0.35], s: 1.55 } };
const PRICE = { wide: { at: [-1.75, COUNTER, 3.2], s: 0.82 }, tall: { at: [3.05, PAY_STEP, -0.35], s: 0.86 } };

function stepShelf(K, { w, top, z: [z0, z1] }) {
  const g = new THREE.Group(), d = z1 - z0, z = (z0 + z1) / 2;
  K.box(w - 0.5, top - COUNTER, d - 0.3, "#a8744c", g, 0, (top + COUNTER) / 2 - 0.15, z - 0.05);
  K.rbox(w, 0.34, d + 0.2, 0.1, "#c58a5f", g, 0, top - 0.17, z);
  for (let i = 0; i <= 5; i++) K.box(0.22, top - COUNTER - 0.3, 0.16, "#b98255", g, (i / 5 - 0.5) * (w - 0.7), (top + COUNTER) / 2 - 0.15, z1 - 0.1);
  K.bake(g, []);
  return g;
}

/** 付款：set({ id, price, coins: [{ id, value }], wallet, tall })；spots 有 `coin:<id>`。wallet 是錢包裡有哪些面額，先抓照片；tall 是讓給攤子的那一塊是直的（手機），擺法不同 */
export const payPlace = (ctx) => shopPlace(ctx, true);
/** 購物：set({ shelf: [{ id, price }], cart: [{ key, id }], total, coins, wallet, tall })；spots 有 `slot:<第幾格>`、`coin:<id>`，籃子與籃內商品用 track */
export const buyPlace = (ctx) => shopPlace(ctx, false);

function shopPlace({ K, P, g, F, theme, still, redraw, cam, picture }, pay) {
  const stall = buildStall(K, theme), live = new THREE.Group();
  g.add(stall.root, live);
  const at = (o, [x, y, z], s = 1) => { o.position.set(x, y, z); o.scale.setScalar(s); };
  const trash = [], keep = (p, parent = live) => { parent.add(p.g); trash.push(p); return p; };
  const sign = keep(priceSign(K, redraw)), bin = keep(basket(K, redraw)), mint = moneyMint({ P, picture, redraw });
  const cards = Array.from({ length: 5 }, () => keep(priceCard(K, redraw)));
  const shelves = {}, trays = {};
  trash.push(mint);

  let state = null, form = "wide", tray = null;
  /** 架上的商品、籃子裡的商品、盤上的錢；hero 是付款的主角 */
  let hero = null, goods = [];
  /** 剛從手上放進籃子的那一個：從放手的地方掉進去，不是從架上飛過來 */
  let dropped = null;
  const cart = new Map(), coins = new Map(), flights = new Map();
  const tags = new Map(), corner = V(0, 0, 0);
  const ray = new THREE.Raycaster(), hold = new THREE.Plane(V(0, 0, -1), 3.4);

  // ---------- 移動：起點到終點，中間可以拋高 ----------
  const go = (o, to, ms, { delay = 0, lift = null, ease = out, done = null } = {}) => {
    const goal = { p: V(to.x, to.y, to.z), s: to.s ?? o.scale.x };
    if (still || !ms) { flights.delete(o); o.position.copy(goal.p); o.scale.setScalar(goal.s); o.rotation.y = 0; done?.(); return; }
    flights.set(o, { p0: o.position.clone(), s0: o.scale.x, r0: o.rotation.y, ...goal, k: -delay / ms, ms, lift, ease, done });
  };
  const fly = (dt) => {
    for (const [o, f] of [...flights]) {
      f.k = Math.min(1, f.k + (dt * 1000) / f.ms);
      const k = f.ease(Math.max(0, f.k));
      o.position.lerpVectors(f.p0, f.p, k); o.scale.setScalar(f.s0 + (f.s - f.s0) * k); o.rotation.y = f.r0 * (1 - k);
      if (f.lift) o.position.addScaledVector(f.lift, 4 * k * (1 - k));
      if (f.k >= 1) { flights.delete(o); f.done?.(); }
    }
  };
  /** 從上面落下來、邊落邊轉正，著地小彈一下 */
  const drop = (o, to, delay = 0) => {
    o.position.set(to.x, to.y + 4.5, to.z); o.rotation.y = still ? 0 : -1.1; o.scale.setScalar(to.s);
    go(o, to, 360, { delay, ease: fall, done: () => go(o, to, 170, { lift: V(0, 0.28, 0), ease: (k) => k }) });
  };
  const gone = (o, to, ms, lift) => go(o, to, ms, { lift, done: () => o.removeFromParent() });

  // ---------- 擺在哪 ----------
  const slot = (i, n = state.shelf.length) => {
    // 直立：前排 2 格、後排 3 格；商品少於三樣就只用前排
    const row = form === "tall" && n > 2 && i < n - 2 ? 1 : 0, steps = STEP[form], { top, z } = steps[row];
    const first = form === "tall" && n > 2 ? (row ? 0 : n - 2) : 0, count = form === "tall" && n > 2 ? (row ? n - 2 : 2) : n, pitch = form === "tall" ? 3.45 : 3.15;
    return { x: (i - first - (count - 1) / 2) * pitch, y: top, z: z[1] - (form === "tall" ? 0.8 : 1.35), s: form === "tall" ? 0.88 : 1, edge: z[1] };
  };
  const trayFor = () => {
    const spec = TRAY[pay ? "pay" : "buy"][form];
    if (!trays[form]) { trays[form] = keep(moneyTray(K, redraw, spec)); at(trays[form].g, spec.at); }
    for (const [k, t] of Object.entries(trays)) t.g.visible = k === form;
    return trays[form];
  };
  const shelfFor = (on) => {
    if (on && !shelves[form]) { shelves[form] = (pay ? [{ ...STEP.tall[0], top: PAY_STEP }] : STEP[form]).map((s) => stepShelf(K, s)); live.add(...shelves[form]); }
    for (const [k, list] of Object.entries(shelves)) list.forEach((o, i) => { o.visible = on && k === form && (i === 0 || state.shelf.length > 2); });
  };

  // ---------- 站著的人 ----------
  const { people } = theme;
  // 付款時店員站在櫃台後面、價格牌與付款盤之間的空隙，臉要高過兩邊；購物時貨架佔了那裡，改站到攤子右前方招呼
  F.person(...(pay ? [[0.1, 2.9, -1.5], -1.57] : [[9.6, 0.3, 7.2], -1.9]), { size: 1.2, coat: people.red, scarf: people.cream, cap: people.cream });
  // 左邊一路排過來的客人
  F.person([-11.1, 0.3, 5], -0.35, { size: 1.15, coat: people.blue, scarf: people.yellow });
  F.person([-12.5, 0, 7.8], 0.75, { size: 0.9, coat: people.yellow, scarf: people.green, cap: people.red });
  F.sheep([-12.6, 0, 11.2], 1.3, { size: 0.95 });
  F.person([14, 0, 10], -2.4, { size: 0.95, coat: people.green, scarf: people.orange });

  function arrange() {
    const tall = form === "tall";
    stall.raise(tall ? 1 : pay ? -0.34 : 0.34);
    shelfFor(!pay || tall);
    tray = trayFor();
    sign.g.visible = pay; bin.g.visible = !pay;
    at(sign.g, PRICE[form].at, PRICE[form].s); at(bin.g, CART[form].at, CART[form].s);
    cards.forEach((card, i) => {
      card.g.visible = !pay && i < state.shelf.length;
      if (card.g.visible) { const s = slot(i); card.g.position.set(s.x, s.y - 0.4 - CARD.h / 2, s.edge + 0.1); }
    });
  }

  function layCoins(before) {
    const spots = packMoney(state.coins.map((c) => c.value), ...tray.area), seen = new Set();
    state.coins.forEach(({ id, value }, i) => {
      const { x, y, s, w, h } = spots[i], to = { x, y, z: 0, s }; seen.add(id);
      let c = coins.get(id);
      if (!c) {
        c = { o: mint.take(value) }; coins.set(id, c); tray.top.add(c.o);
        c.o.position.set(x * 0.6, -tray.size[1] - 1.5, 3.2); c.o.scale.setScalar(s);
        go(c.o, to, before ? 220 : 0, { lift: V(0, 0, 0.8) });
      } else {
        if (c.o.parent !== tray.top) { tray.top.add(c.o); go(c.o, to, 0); } else if (c.x !== x || c.y !== y || c.s !== s) go(c.o, to, 200);
      }
      Object.assign(c, { x, y, s, w, h });
    });
    for (const [id, c] of coins) if (!seen.has(id)) { coins.delete(id); gone(c.o, { x: c.x, y: c.y - 0.4, z: 1.6, s: 0.01 }, before ? 150 : 0); }
    tray.empty(!state.coins.length);
  }

  function layCart(before) {
    const seen = new Set(), n = state.cart.length, scale = CART[form].s;
    state.cart.forEach(({ key, id }, i) => {
      const to = basketSpot(i, n); seen.add(key);
      let c = cart.get(key);
      if (!c) {
        c = { o: buildProduct(P, id), id }; cart.set(key, c); bin.g.add(c.o);
        const from = c.o.position.copy(dropped?.id === id ? dropped.p : home(id)); bin.g.updateWorldMatrix(true, false); live.updateWorldMatrix(true, false);
        bin.g.worldToLocal(live.localToWorld(from)); c.o.scale.setScalar(1 / scale);
        if (dropped?.id === id) go(c.o, to, 200, { ease: fall }); else go(c.o, to, before ? 430 : 0, { lift: V(0, 2.4, 0.6) });
      } else if (!before || c.i !== i || c.n !== n) go(c.o, to, before ? 220 : 0);
      Object.assign(c, { i, n, to });
    });
    for (const [key, c] of cart) if (!seen.has(key)) {
      cart.delete(key);
      const back = home(c.id); bin.g.worldToLocal(live.localToWorld(back));
      gone(c.o, { x: back.x, y: back.y, z: back.z, s: 1 / scale }, before ? 340 : 0, V(0, 1.6, 0.6));
    }
    dropped = null;
    bin.write(state.total);
  }
  /** 這個商品在架上的位置（架上沒有就從正上方） */
  const home = (id) => { const i = state.shelf.findIndex((p) => p.id === id); if (i < 0) return V(CART[form].at[0], 9, 2); const s = slot(i); return V(s.x, s.y, s.z); };

  function spots() {
    if (!state) return [];
    const list = [], add = (key, parent, a, b) => { parent.updateWorldMatrix(true, false); list.push({ key, box: new THREE.Box3(V(...a), V(...b)).applyMatrix4(parent.matrixWorld) }); };
    if (!pay) {
      state.shelf.forEach((_, i) => { const s = slot(i); add(`slot:${i}`, live, [s.x - 1.35, s.y - 0.45 - CARD.h, s.z], [s.x + 1.35, s.y + 2.45, s.edge + 0.2]); });
      const { w, d, h } = BASKET; add("cart", bin.g, [-w / 2, 0, -d / 2], [w / 2, h + 1, d / 2]);
      for (const [key, { to }] of cart) add(`item:${key}`, bin.g, [to.x - 1.15 * to.s, to.y, to.z], [to.x + 1.15 * to.s, to.y + 2.35 * to.s, to.z]);
    }
    for (const [id, c] of coins) add(`coin:${id}`, tray.top, [c.x - c.w / 2, c.y - c.h / 2, 0], [c.x + c.w / 2, c.y + c.h / 2, 0.05]);
    return list;
  }

  /** 每一格都量，鏡頭在飛的時候也跟得上；位置沒變就不寫 */
  function follow() {
    if (!tags.size) return;
    const found = new Map(spots().map((s) => [s.key, s.box]));
    const rect = (box) => {
      const r = { l: 9, t: 9, r: -9, b: -9 };
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(cam);
        const x = (corner.x + 1) / 2, y = (1 - corner.y) / 2;
        r.l = Math.min(r.l, x); r.r = Math.max(r.r, x); r.t = Math.min(r.t, y); r.b = Math.max(r.b, y);
      }
      return r;
    };
    const whole = { l: 0, t: 0, r: 1, b: 1 }, bag = found.has("cart") ? rect(found.get("cart")) : whole, pc = (n) => `${(n * 100).toFixed(2)}%`;
    for (const [key, tag] of tags) {
      const box = found.get(key); if (!box) continue;
      const a = key === "cart" ? bag : rect(box), by = key === "cart" ? whole : bag, w = by.r - by.l, h = by.b - by.t;
      const css = `left:${pc((a.l - by.l) / w)};top:${pc((a.t - by.t) / h)};width:${pc((a.r - a.l) / w)};height:${pc((a.b - a.t) / h)}`;
      if (css !== tag.css) tag.el.style.cssText = tag.css = css;
    }
  }

  const idsOf = (s) => s && (pay ? s.id : s.shelf.map((p) => p.id).join());

  return {
    shots: {
      setup: { f: [-0.2, pay ? 7.8 : 8.7, 2], w: 30, h: pay ? 20.5 : 22.5, el: 16, az: -16, sway: 5, tall: { w: 25 } },
      play: pay
        ? { f: [0, 5.7, 2.6], w: 18.6, h: 7.9, el: 17, az: 0, tall: { f: [0, 6.6, 1.6], w: 11.2, h: 11 } }
        : { f: [0, 5.7, 1.6], w: 17.8, h: 9.2, el: 18, az: 0, tall: { f: [0, 7.9, 1], w: 11.2, h: 14.4, el: 17 } },
    },
    moving: [live, stall.frame, stall.upper],

    set(next) {
      // 換了擺法就當作重新擺一次，東西直接到位
      const turned = !!next.tall !== (form === "tall"), before = turned ? null : state, fresh = idsOf(state) !== idsOf(next);
      if (turned) form = next.tall ? "tall" : "wide";
      state = next; arrange(); mint.preload(next.wallet);
      if (pay) {
        sign.write(next.price);
        const { at: [x, y, z], s } = HERO[form], to = { x, y, z, s };
        if (fresh) { if (hero) { flights.delete(hero); hero.removeFromParent(); } hero = buildProduct(P, next.id); live.add(hero); if (before) drop(hero, to); else go(hero, to, 0); } else if (!before) go(hero, to, 0);
      } else {
        next.shelf.forEach((p, i) => cards[i].write(p.price));
        if (fresh || !before) {
          goods.forEach((o) => { flights.delete(o); o.removeFromParent(); });
          goods = next.shelf.map((p, i) => { const o = buildProduct(P, p.id); live.add(o); if (before) drop(o, slot(i), i * 55); else go(o, slot(i), 0); return o; });
          for (const [key, c] of cart) { cart.delete(key); flights.delete(c.o); c.o.removeFromParent(); }
        }
        layCart(before && !fresh);
      }
      layCoins(!!before);
      redraw();
    },

    /** 指到架上的商品（拿不到就 null）：往前浮一點 */
    hover(i) {
      goods.forEach((o, j) => { const s = slot(j), up = i === j; if (!flights.has(o) || up) go(o, up ? { ...s, y: s.y + 0.3, z: s.z + 0.3, s: s.s * 1.08 } : s, 140); });
      redraw();
    },
    /** 拖著架上第 i 格走：x、y 是整張畫布上的位置（−1…1，y 朝上）。商品走在櫃台上方那個直立的平面 */
    drag(i, x, y) {
      const o = goods[i]; if (!o) return;
      ray.setFromCamera({ x, y }, cam); ray.ray.intersectPlane(hold, o.position); live.worldToLocal(o.position);
      flights.delete(o); o.position.y -= 1.2; o.scale.setScalar(1.08);
      redraw();
    },
    /** 放手：放進籃子就在架上補一個新的，沒放進去就飛回架上。籃子裡多一個由接著的 set 來 */
    release(i, inside) {
      const o = goods[i]; if (!o) return;
      if (inside) { dropped = { id: state.shelf[i].id, p: o.position.clone() }; const s = slot(i); o.position.set(s.x, s.y, s.z); o.scale.setScalar(0.4); }
      go(o, slot(i), inside ? 200 : 220);
      redraw();
    },

    /**
     * 讓 DOM 元素跟著場景裡的東西走。`cart` 用整張畫布的百分比，`item:<key>` 是籃子那個元素的子元素，用籃子的百分比。
     * 籃子要能放東西進去、又要包著籃內的按鈕，World 的 spots（一層平的按鈕）做不到，所以自己量
     */
    track(key, el) { if (el) tags.set(key, { el, css: "" }); else tags.delete(key); },

    tick(t, dt) {
      stall.flags.forEach((o, i) => { o.rotation.y = -0.25 + Math.sin(t * 2.4 + i) * 0.28; });
      const moved = flights.size > 0; // 剛好落定的那一格也要畫，不然最後一枚會停在半空
      fly(dt); follow();
      return moved;
    },

    spots,

    dispose() { flights.clear(); for (const t of trash) t.dispose(); },
  };
}
