// 一番賞的抽籤攤（日本祭典的くじ引き屋台）：檯子上一座側面是三角形的斜台，橫放一排排的籤。點一張，那張飄到鏡頭前讓人撕。
// 台上的籤是貼圖，拿下來那一張才換成會撕開的模型；兩者同一個模型拍的，換的時候看不出來。
import * as THREE from "three";
import { clamp, mix, smooth } from "@/components/home/islands/models";
import { BRAND } from "@/lib/design-tokens";
import { BOARD_MAX, BOARD_MS, boardLayout, boardPlaces, FACE, TICKET } from "@/lib/ichiban/board";
import { STALL_SIGNS } from "./faces";
import { textPlane } from "./models";
import { buildTicket, COLORWAYS, parseTicket, ticketLights, ticketTints } from "./ticket";

const V3 = THREE.Vector3, RED = "#e2583a", CREAM = "#fff3dc", WOOD = "#b98255", BLUE = "#4a6fb0";
/** 斜台往後靠的角度、寬、斜面長；籤排在 FACE.area 這一塊。檯面高 TOP，斜面下緣在 z = FOOT */
const LEAN = 0.68, W = 10.6, LONG = 6.5, { area: AREA, mid: MID } = FACE, TOP = 2.7, FOOT = 2.3;
/** 攤子的寬、前後柱的 z、布簾下緣的高度；鏡頭要從布簾底下看得到斜台最上排 */
const WIDE = 12.4, FRONT = 3.4, BACK = -3, EAVE = 9.5;

/** 祭典的抽籤攤：紅白棚頂、寫字的布簾、燈籠、背後的紅白幕、旁邊的旗子 */
function stallFrame(K, root, ready) {
  const { box, rbox, cyl, mesh, m } = K, stripes = 9, sw = WIDE / stripes, tone = (i) => (i % 2 ? CREAM : RED);
  for (const s of [-1, 1]) { cyl(0.16, 0.16, 11.2, WOOD, root, s * (WIDE / 2 - 0.4), 5.6, FRONT, 10); cyl(0.16, 0.16, 12.2, WOOD, root, s * (WIDE / 2 - 0.4), 6.1, BACK, 10); }
  // 檯子：藍布圍著，上面一片木檯面
  rbox(WIDE - 1.4, TOP - 0.3, 5.6, 0.12, BLUE, root, 0, (TOP - 0.3) / 2, 0.1); rbox(WIDE - 1.35, 0.4, 5.66, 0.06, CREAM, root, 0, 0.75, 0.1); rbox(WIDE - 0.9, 0.35, 6.2, 0.12, WOOD, root, 0, TOP - 0.17, 0.1);
  // 背後的紅白幕
  for (let i = 0; i < stripes; i++) box((WIDE - 0.8) / stripes, 9.2, 0.12, tone(i), root, ((i - (stripes - 1) / 2) * (WIDE - 0.8)) / stripes, 7.2, BACK);
  // 棚頂往前斜，前緣掛布簾，邊上一片片圓角的垂片
  const ridge = 12.9, eave = EAVE + 1.95, deep = FRONT - BACK + 1, roof = new THREE.Group(); roof.position.set(0, (ridge + eave) / 2, (FRONT + BACK) / 2); roof.rotation.x = Math.atan2(ridge - eave, deep); root.add(roof);
  for (let i = 0; i < stripes; i++) box(sw, 0.16, Math.hypot(deep, ridge - eave), tone(i), roof, (i - (stripes - 1) / 2) * sw, 0, 0);
  const flap = (w, h) => { const o = new THREE.Shape(), r = w * 0.42; o.moveTo(-w / 2, 0); o.lineTo(-w / 2, r - h); o.quadraticCurveTo(-w / 2, -h, r - w / 2, -h); o.lineTo(w / 2 - r, -h); o.quadraticCurveTo(w / 2, -h, w / 2, r - h); o.lineTo(w / 2, 0); return new THREE.ExtrudeGeometry(o, { depth: 0.12, bevelEnabled: false, curveSegments: 6 }); };
  const front = FRONT + 0.5; box(WIDE + 0.1, 1.95, 0.16, RED, root, 0, EAVE + 1, front);
  for (let i = 0; i < stripes; i++) mesh(flap(sw, 0.65), m(tone(i + 1)), root, (i - (stripes - 1) / 2) * sw, EAVE + 0.05, front - 0.06);
  const n = 5, dz = deep / n; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const f = mesh(flap(dz, 1.1), m(tone(i)), root, (s * WIDE) / 2, mix(eave, ridge, (i + 0.5) / n) + 0.1, front - (i + 0.5) * dz); f.rotation.y = (s * Math.PI) / 2; }
  const sign = textPlane(6.6, 1.8, ready); sign.plane.position.set(0, EAVE + 1, front + 0.1); root.add(sign.plane); sign.write(...STALL_SIGNS[0]);
  for (const s of [-1, 1]) {
    const x = s * (WIDE / 2 + 0.1), z = front + 0.2, y = EAVE - 0.75; cyl(0.03, 0.03, 0.8, "#3b4560", root, x, y + 1, z, 6);
    mesh(new THREE.SphereGeometry(0.6, 20, 14).scale(1, 1.15, 1), m(RED), root, x, y, z); cyl(0.33, 0.33, 0.18, "#3b4560", root, x, y + 0.67, z, 16); cyl(0.33, 0.33, 0.18, "#3b4560", root, x, y - 0.67, z, 16);
  }
  // 旗子
  const fx = WIDE / 2 + 2.4, fz = 1.6; cyl(0.1, 0.1, 9.4, WOOD, root, fx - 0.85, 4.7, fz, 8); cyl(0.07, 0.07, 1.9, WOOD, root, fx, 9.2, fz, 8).rotation.z = Math.PI / 2; box(1.6, 6.4, 0.1, CREAM, root, fx + 0.06, 5.9, fz);
  return [sign, ...STALL_SIGNS.slice(1).map(([text, color], i) => { const t = textPlane(1.35, 1.6, ready); t.plane.position.set(fx + 0.06, 7.6 - i * 1.9, fz + 0.07); root.add(t.plane); t.write(text, color); return t; })];
}

export function ichibanBoard(K, g, scene, ready) {
  const { rbox, mesh, m } = K, root = new THREE.Group(), face = new THREE.Group(); g.add(root); root.add(face); const signs = stallFrame(K, root, ready);
  // 斜台：側面是實心的三角形，籤橫放在斜面上
  const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(LONG * Math.sin(LEAN), 0); tri.lineTo(LONG * Math.sin(LEAN), LONG * Math.cos(LEAN)); tri.closePath();
  mesh(new THREE.ExtrudeGeometry(tri, { depth: W - 0.3, bevelEnabled: false }).rotateY(Math.PI / 2), m("#f2b632"), root, 0.15 - W / 2, TOP, FOOT);
  face.position.set(0, TOP, FOOT); face.rotation.x = -LEAN;
  rbox(W, LONG, 0.2, 0.08, "#f2b632", face, 0, MID, 0); 
  // 棚子的影子落在籤之間會很碎，台面不接影子
  const bed = rbox(W - 0.35, LONG - 0.35, 0.12, 0.05, CREAM, face, 0, MID, 0.07); bed.receiveShadow = false;

  // ---------- 台上的籤 ----------
  const slab = K.slab(TICKET.w, TICKET.h, 0.02, 0.32).rotateX(Math.PI / 2);
  const holes = K.C.inst(slab, K.m("#ead9b8", { top: "#ead9b8", right: "#ead9b8" }), BOARD_MAX, face); holes.castShadow = holes.receiveShadow = false; holes.frustumCulled = false;
  const map = new THREE.TextureLoader().load("/images/ichiban/tickets.webp", ready); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const paper = new THREE.MeshBasicMaterial({ map, alphaTest: 0.5 }), n = COLORWAYS.length;
  const sheets = COLORWAYS.map((_, i) => {
    const geo = new THREE.PlaneGeometry(TICKET.w, TICKET.h), uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, (n - 1 - i + uv.getY(k)) / n);
    const im = new THREE.InstancedMesh(geo, paper, BOARD_MAX); im.castShadow = true; im.frustumCulled = false; face.add(im); return im;
  });
  const none = new THREE.Matrix4().makeScale(0, 0, 0), mm = new THREE.Matrix4(), at = new V3(), size = new V3(), flat = new THREE.Quaternion();
  let view = { total: 0, slots: [], chosen: null, prize: null }, layout = boardLayout(1, ...AREA), places = [], lift = null, key = "";
  const spotOf = (place, up = 0) => mm.compose(at.set(layout.spots[place].x, layout.spots[place].y + MID, 0.2 + up), flat, size.setScalar(layout.scale * (1 + up * 0.12)));

  function lay() {
    layout = boardLayout(view.total, ...AREA); places = boardPlaces(view.total, view.slots);
    holes.count = layout.spots.length; layout.spots.forEach((p, i) => holes.setMatrixAt(i, mm.compose(at.set(p.x, p.y + MID, 0.13), flat, size.setScalar(layout.scale)))); holes.instanceMatrix.needsUpdate = true; holes.boundingSphere = null;
    for (const im of sheets) { im.count = layout.spots.length; for (let i = 0; i < im.count; i++) im.setMatrixAt(i, none); im.instanceMatrix.needsUpdate = true; }
    places.forEach((place, i) => { if (held?.index !== i) sheets[view.slots[i] % n].setMatrixAt(place, spotOf(place, i === lift ? 0.45 : 0)); });
  }

  // ---------- 拿下來的那一張 ----------
  const lights = ticketLights(), veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: BRAND.ink, transparent: true, opacity: 0, depthWrite: false })); veil.visible = false; veil.renderOrder = 1; scene.add(lights, veil);
  let source = null, loading = null, held = null, torn = 0;
  const home = new THREE.Matrix4(), hp = new V3(), hq = new THREE.Quaternion(), hs = new V3(), tp = new V3(), tq = new THREE.Quaternion(), tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.06, 0, 0)), sway = new THREE.Quaternion(), e = new THREE.Euler(), out = new V3(), side = new V3();
  /** 模型還沒到就先拿貼圖那張飛，到了換上去 */
  function dress() {
    held.ticket?.dispose(); held.written = false;
    if (source) { held.ticket = buildTicket(source, held.slot); held.ticket.peel(torn); } else {
      const group = new THREE.Group(); group.add(new THREE.Mesh(sheets[held.slot % n].geometry, paper));
      held.ticket = { group, peel() {}, write: null, dispose: () => group.removeFromParent() };
    }
    held.real = !!source; scene.add(held.ticket.group);
  }
  const drop = () => { held?.ticket.dispose(); held = null; veil.visible = false; lay(); };

  return {
    root, moving: [bed, holes, ...sheets],
    /** 匯出給自己的引擎：整座攤子是一個會縮小的節點（role: "stall"），台上的籤在 worker 裡做，不匯出 */
    exports: () => {
      Object.assign(face, { name: "board" }); Object.assign(holes, { name: "holes" }).count = 1;
      signs.forEach(({ plane }, i) => { plane.name = `sign${i}`; plane.material.map = new THREE.CanvasTexture(Object.assign(document.createElement("canvas"), { width: 1, height: 1 })); });
      const rgb = ({ r, g, b }, k = 1) => [r * k, g * k, b * k], [sky, key] = lights.children;
      return { skip: sheets, extra: { ichiban: {
        tints: COLORWAYS.map((_, i) => Object.fromEntries(Object.entries(ticketTints(i)).map(([name, c]) => [name, rgb(c)]))),
        lights: { sky: rgb(sky.color, sky.intensity), ground: rgb(sky.groundColor, sky.intensity), key: rgb(key.color, key.intensity), keyDir: key.position.toArray() },
      } } };
    },
    /** 先抓會撕開的模型；抓不到回傳 false */
    load: (fetchModel) => (loading ??= fetchModel().then(parseTicket).then((s) => { source = s; if (held) { dress(); ready(); } return true; }, () => { loading = null; return false; })),
    /** 總共幾張、剩哪幾張（原本的編號）、拿下第幾張、那張的獎項 */
    set(next) {
      const was = view; view = next;
      if (next.chosen !== was.chosen) {
        if (next.chosen !== null) { if (held) drop(); torn = 0; held = { index: next.chosen, slot: next.slots[next.chosen], place: boardPlaces(next.total, next.slots)[next.chosen], at: performance.now(), way: "pick" }; dress(); }
        // 還在台上就放回去，抽走了就往下收
        else if (held) { held.way = next.total === was.total && next.slots.includes(held.slot) ? "back" : "gone"; held.at = performance.now(); held.index = held.way === "back" ? held.index : -1; }
      }
      const now = `${next.total}|${next.slots.join()}|${next.chosen}`; if (now !== key) { key = now; lift = null; lay(); }
    },
    peel(k) { torn = k; held?.ticket.peel(k); },
    /** 滑過或用鍵盤移到的那張浮起來 */
    lift(i) { if (i === lift) return false; lift = i; lay(); return true; },
    /** 這條視線點到第幾張 */
    pick(ray) { const hit = ray.intersectObject(holes)[0]; const i = hit ? places.indexOf(hit.instanceId) : -1; return i < 0 ? null : i; },
    /** room：票要多寬（佔鏡頭在 1 單位遠處看到的寬度）。回傳還有沒有在動 */
    step(now, cam, far, room, still) {
      lights.quaternion.copy(cam.quaternion);
      if (!held) return false;
      const t = still ? 1 : clamp((now - held.at) / BOARD_MS[held.way]), k = held.way === "pick" ? smooth(t) : held.way === "back" ? 1 - smooth(t) : 1;
      if (t === 1 && held.way !== "pick") { drop(); return true; }
      if (held.real && view.prize && !held.written) { held.written = true; held.ticket.write(view.prize, ready); }
      face.updateWorldMatrix(true, false); home.multiplyMatrices(face.matrixWorld, spotOf(held.place)).decompose(hp, hq, hs);
      const d = far * 0.45; out.set(0, 0, -1).applyQuaternion(cam.quaternion); side.set(0, 1, 0).applyQuaternion(cam.quaternion);
      tp.copy(cam.position).addScaledVector(out, d).addScaledVector(side, held.way === "gone" ? -d * 0.6 * t * t : 0); tq.copy(cam.quaternion).multiply(tilt);
      // 飄過來：先離開台面再往前，路上左右輕輕擺一下
      const o = held.ticket.group, air = Math.sin(k * Math.PI);
      o.position.lerpVectors(hp, tp, k).addScaledVector(side, air * d * 0.05); o.quaternion.slerpQuaternions(hq, tq, k).multiply(sway.setFromEuler(e.set(air * 0.22, air * -0.16, Math.sin(k * Math.PI * 2) * 0.09)));
      o.scale.setScalar(Math.exp(mix(Math.log(hs.x), Math.log((room * d) / TICKET.w), k)));
      // 後面壓暗，票才跳出來
      veil.visible = true; veil.material.opacity = 0.38 * (held.way === "gone" ? 1 - t : k); veil.position.copy(cam.position).addScaledVector(out, d * 1.25); veil.quaternion.copy(cam.quaternion); veil.scale.setScalar(d * 6);
      return t < 1;
    },
  };
}
