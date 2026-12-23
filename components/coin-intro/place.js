// 認識新臺幣的 three.js 版：只在開發時用（/three/coin-intro），跟正式頁自己的引擎（components/coin-intro-lite/）比對畫面。
// 美術館的一面牆：五張鈔票裱框掛著、每張一盞聚光燈，前面四座展台立著硬幣。位置在 layout.ts、顏色與牆的 shader 在 look.ts，兩版共用。
import * as THREE from "three";
import { moneyMint } from "@/components/coin/money3d";
import { COIN_THICK, NOTE_THICK } from "@/components/coin/money-size";
import { smooth } from "@/components/home/islands/models";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";
import { BRASS, CLIP, EDGE, FLIP, HEAD, PLATE, PLINTH, SKIRTING, TRACK, WALL, introLayout, lampAt, lampFor, pieceAt } from "./layout";
import { FLOOR_COLORS, FLOOR_COUNT, GLOW, IRON, PAPER, SEASONS, WALL_COUNT, dim, frameShape, gild, litGLSL, plinth, wallColors } from "./look";
import { paintPlate, plateSize } from "./plate";

const PI = Math.PI, UP = PI / 2, color = (c) => new THREE.Color(...c), hex = (c) => `#${color(c).getHexString()}`;

function plate(value, w, picture, redraw) {
  const canvas = document.createElement("canvas"); [canvas.width, canvas.height] = plateSize(w);
  const map = new THREE.CanvasTexture(canvas); map.anisotropy = 8;
  const draw = () => { paintPlate(canvas.getContext("2d"), value, canvas.height, CANVAS_FAMILY); map.needsUpdate = true; redraw(); };
  draw(); loadCanvasFont("900 60px", `${value} 元`).then(draw, () => {});
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, PLATE.h), picture(map)); o.receiveShadow = true;
  return o;
}

/** 牆與地板。on 是每盞燈多亮，直接改裡面的數字 */
function litMaterial({ dark, bright }, { lights, lamps = [], shades }, on, floor) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uDark: { value: color(dark) }, uBright: { value: color(bright) }, uOn: { value: on },
      uLight: { value: lights.map((v) => new THREE.Vector4(...v)) }, uLamp: { value: lamps.map((v) => new THREE.Vector2(...v)) }, uShade: { value: shades.map((v) => new THREE.Vector4(...v)) },
    },
    vertexShader: "varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `varying vec3 vP;${litGLSL(floor ? FLOOR_COUNT : WALL_COUNT, floor)}
      void main(){
        gl_FragColor = vec4(litAt(vP), 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += grain(gl_FragCoord.xy);
      }`,
  });
}

/** 把每個頂點的顏色寫進幾何 */
function tinted(geo, colorAt) {
  const p = geo.attributes.position, n = geo.attributes.normal, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) out.set(colorAt([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)]), i * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return geo;
}
const gilded = (geo) => tinted(geo, (_, n) => gild(n));
function frameGeometry(w, h) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(frameShape(w, h), 3)); geo.computeVertexNormals();
  return gilded(geo);
}

/** @param {boolean} tall 直的螢幕 */
export const introPlace = (tall) => (ctx) => {
  const { K, P, g, F, theme, still, redraw, picture } = ctx, { navy, people } = SEASONS[theme.key], L = introLayout(tall);
  const moving = [], add = (geo, mat, x = 0, y = 0, z = 0, to = g) => K.mesh(geo, mat, to, x, y, z), far = (o) => { o.castShadow = false; return o; };
  const flat = K.C.mat("#ffffff", { top: "#ffffff", right: "#ffffff", tint: 1, vertex: true, noShade: true });
  const paper = P.m(PAPER, { top: PAPER, right: PAPER }), iron = P.m(IRON.base, IRON), glow = P.m(GLOW, { top: GLOW, right: GLOW, noShade: true });

  // ---------- 牆、地板、踢腳板 ----------
  const billOn = L.bills.map(() => (still ? 1 : 0)), coinOn = L.stands.map(() => (still ? 1 : 0)), tone = wallColors(navy);
  for (const o of [
    add(new THREE.PlaneGeometry(160, 90), litMaterial(tone, L.wall, billOn, false), 0, 45, WALL),
    add(new THREE.PlaneGeometry(160, 60).rotateX(-UP), litMaterial(FLOOR_COLORS, L.floor, coinOn, true), 0, 0, WALL + 30),
  ]) { o.castShadow = o.receiveShadow = false; moving.push(o); }
  far(add(new THREE.BoxGeometry(...SKIRTING), P.m(hex(tone.skirting)), 0, 0.27, WALL + 0.11));

  // ---------- 軌道燈 ----------
  far(add(new THREE.BoxGeometry(...TRACK), iron, 0, L.lampY + 1.35, L.lampZ));
  for (const { at, aim } of L.heads) {
    const head = new THREE.Group(); head.position.set(...at); g.add(head);
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...aim).normalize());
    for (const [r0, r1, h, y] of HEAD.iron) far(add(new THREE.CylinderGeometry(r0, r1, h, 24), iron, 0, y, 0, head));
    far(add(new THREE.SphereGeometry(HEAD.bulb.r, 20, 12).scale(1, HEAD.bulb.flat, 1), glow, 0, HEAD.bulb.y, 0, head));
    far(add(new THREE.CylinderGeometry(HEAD.rod.r, HEAD.rod.r, HEAD.rod.h, 10), iron, at[0], L.lampY + 0.9, L.lampZ));
  }

  // ---------- 展品 ----------
  const mint = moneyMint(ctx, { both: true }), pieces = new Map();
  for (const p of L.pieces) {
    const { value, x, y, z, w, h, bill } = p, { w: wide, y: tagY, z: tagZ } = PLATE[bill ? "bill" : "coin"];
    // piece 是整件展品、pivot 繞直軸翻面；模型的面額那面朝前，先轉過來讓人像那面（正面）朝前
    const piece = new THREE.Group(), pivot = new THREE.Group(), money = mint.take(value); g.add(piece); piece.add(pivot); pivot.add(money); moving.push(piece);
    money.scale.set(p.scale, p.scale, p.scale * p.thin); money.rotation.y = PI; money.position.z = ((bill ? NOTE_THICK : COIN_THICK) * p.scale * p.thin) / 2;
    piece.position.set(x, y, z);
    const tag = plate(value, wide, picture, redraw), brass = gilded(new THREE.BoxGeometry(wide + BRASS.rim, BRASS.h, BRASS.d));
    if (bill) {
      const W = w + EDGE * 2, H = h + EDGE * 2;
      add(new THREE.BoxGeometry(W - 0.3, H - 0.3, 0.1), paper, 0, 0, 0.05, piece); add(frameGeometry(W, H), flat, 0, 0, 0, piece);
      add(brass, flat, 0, -H / 2, tagZ, piece); tag.position.set(0, -H / 2, tagZ + PLATE.ahead); piece.add(tag);
    } else {
      for (const [a, b, d, at] of PLINTH) moving.push(add(tinted(new THREE.BoxGeometry(a, b, d), plinth), flat, x, at, z));
      for (const s of [-1, 1]) moving.push(add(gilded(new THREE.BoxGeometry(...CLIP.size)), flat, x + s * w * CLIP.x, CLIP.y, z));
      moving.push(add(brass, flat, x, tagY, z + tagZ)); tag.position.set(x, tagY, z + tagZ + PLATE.ahead); g.add(tag); moving.push(tag);
    }
    pieces.set(value, { ...p, piece, pivot, at: 0, from: 0, to: 0, k: 1, lift: 0 });
  }

  // ---------- 看展的人 ----------
  const dye = (c) => hex(dim(c, navy));
  for (const { at, turn, coat, scarf, skin, cap, ...o } of L.guests) F.person(at, turn, { coat: dye(people[coat]), scarf: dye(people[scarf]), skin: dye(skin), cap: dye(people[cap]), ...o });

  // ---------- 鏡頭與按鈕 ----------
  // 全景的鏡頭不晃，疊在錢上的按鈕才按得準；sway 給一個趨近 0 的數，人照樣會動
  const shots = { ...L.shots, all: { ...L.shots.all, sway: Number.MIN_VALUE } };
  const spots = L.boxes.map(({ key, min, max }) => ({ key, box: new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max)) }));

  const pose = (p) => { const { z, pivotY, pivotZ } = pieceAt(p, p.at, p.lift); p.pivot.rotation.y = p.at; p.piece.position.z = z; p.pivot.position.set(0, pivotY, pivotZ); };
  for (const p of pieces.values()) pose(p);

  const switches = [...L.bills.map((v, i) => [billOn, i, v]), ...L.stands.map((v, i) => [coinOn, i, v])];
  let state = { value: null, back: false, hover: null }, since = still ? 9 : 0;
  const dimmer = (dt) => {
    let busy = since < lampAt(switches.length);
    since += dt;
    switches.forEach(([on, i, v], order) => {
      const to = since < lampAt(order) ? 0 : lampFor(v, state.value, state.hover);
      if (Math.abs(to - on[i]) < 0.004) return;
      on[i] = still ? to : on[i] + (to - on[i]) * (1 - Math.exp(-dt * 9)); busy = true;
    });
    return busy;
  };
  return {
    moving, shots, land: false,
    /** 打開說明卡時收掉全部的按鈕，才不會有看不見的按鈕留在卡片底下 */
    spots: () => (state.value === null ? spots : []),
    /** state：value 正在看的面額（null 是全景）、back 翻到背面、hover 指到或按 Tab 停在哪一枚 */
    set(next) {
      state = next;
      for (const [value, p] of pieces) {
        const to = value === state.value && state.back ? PI : 0;
        if (to !== p.to) { p.from = p.at; p.to = to; p.k = 0; }
        if (still) { p.at = p.to; p.k = 1; pose(p); }
      }
      if (still) dimmer(0);
    },
    tick(_, dt) {
      let busy = still ? false : dimmer(dt);
      for (const [value, p] of pieces) {
        const up = !still && state.value === null && state.hover === value ? 1 : 0;
        if (p.k >= 1 && Math.abs(up - p.lift) < 0.002) continue;
        p.k = Math.min(1, p.k + dt / FLIP); p.at = p.from + (p.to - p.from) * smooth(p.k);
        p.lift += (up - p.lift) * (1 - Math.exp(-dt * 14));
        pose(p); busy = true;
      }
      return busy;
    },
    dispose: () => mint.dispose(),
  };
};
