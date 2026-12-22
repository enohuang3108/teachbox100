// 認識新臺幣在首頁世界裡的地方：美術館的一面牆。五張鈔票裱框掛著、每張一盞聚光燈，前面四座展台立著硬幣。
// 牆與地板鋪到畫面外；光圈、光束與畫框的影子都畫在牆和地板的材質裡，不另外打燈。地面 y=0、正面朝 +z，人 3.2 高。
import * as THREE from "three";
import { COIN_THICK, MONEY as SIZE, NOTE_THICK, moneyMint } from "@/components/coin/money3d";
import { smooth } from "@/components/home/islands/models";
import { BRAND } from "@/lib/design-tokens";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";
import { MONEY, isBill } from "@/lib/coin/introduction";

const PI = Math.PI, UP = PI / 2;
/** 硬幣照真的直徑、鈔票照真的長度（mm）；兩邊各用各的比例，硬幣才看得清楚 */
const MM = { 1: 20, 5: 22, 10: 26, 50: 28, 100: 145, 200: 150, 500: 155, 1000: 160, 2000: 165 }, COIN = 4.1 / 28, BILL = 4.4 / 70;
/** 裱在框裡的鈔票要平，兩端不翹 */
const NOTE_FLAT = 0.2;
/** 牆面的 z、展台的 z 與高度；畫框外緣到鈔票多寬（金框＋襯紙）、兩張畫隔多遠 */
const WALL = -5, STAND_Z = 4.4, STAND = 1.8, GILT = 0.5, EDGE = GILT + 0.26;
const FIRST = 8.75, PITCH = 6.85, FLIP = 0.8;
/** 每一排掛哪幾張（從下往上）、燈在軌道上的 x（跟 rows 同一個順序）；直的螢幕一排兩張，鈔票才夠大 */
const HANG = {
  wide: { rows: [[100, 200, 500], [1000, 2000]], lamps: [-11.8, 0, 11.8, -6, 6], gap: 1.9, coins: 9.5, view: 39.5 },
  tall: { rows: [[100, 200], [500, 1000], [2000]], lamps: [-9.4, 9.4, -4.4, 4.4, 0], gap: 1.1, coins: 5.9, view: 25.2 },
};

/** 面額牌：奶油色的牌子、深色的大字 */
function plate(text, w, h, picture, redraw) {
  const canvas = document.createElement("canvas"); canvas.width = 512; canvas.height = Math.round((512 * h) / w);
  const c = canvas.getContext("2d"), map = new THREE.CanvasTexture(canvas); map.anisotropy = 8;
  const draw = () => {
    c.fillStyle = "#fffaf0"; c.fillRect(0, 0, 512, canvas.height);
    c.fillStyle = BRAND.ink; c.textAlign = "center"; c.textBaseline = "alphabetic";
    let size = canvas.height * 0.92;
    do { size *= 0.97; c.font = `900 ${size}px ${CANVAS_FAMILY}`; } while (c.measureText(text).width > 476);
    c.fillText(text, 256, canvas.height / 2 + size * 0.36);
    map.needsUpdate = true; redraw();
  };
  draw(); loadCanvasFont("900 60px", text).then(draw, () => {});
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), picture(map)); o.receiveShadow = true;
  return o;
}

/** 把顏色壓到指定的亮度：牆在哪一季都一樣深，鈔票才都跳得出來 */
function level(hex, y) {
  const c = new THREE.Color(hex);
  return c.multiplyScalar(y / (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b));
}

/** 牆與地板共用：依世界座標算這一點被照得多亮。lights 是 [中心 x, 中心, 半寬, 半高]，shades 是擋住光的東西（同樣四個數） */
function litMaterial({ dark, bright, lights, lamps, shades, on, floor }) {
  const n = lights.length, k = shades.length;
  return new THREE.ShaderMaterial({
    uniforms: {
      uDark: { value: dark }, uBright: { value: bright }, uOn: { value: on },
      uLight: { value: lights.map((v) => new THREE.Vector4(...v)) }, uLamp: { value: lamps.map((v) => new THREE.Vector2(...v)) }, uShade: { value: shades.map((v) => new THREE.Vector4(...v)) },
    },
    vertexShader: "varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `
      uniform vec3 uDark, uBright; uniform float uOn[${n}]; uniform vec4 uLight[${n}]; uniform vec2 uLamp[${n}]; uniform vec4 uShade[${k}];
      varying vec3 vP;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec2 p = ${floor ? "vP.xz" : "vP.xy"};
        float lit = 0.0;
        for (int i = 0; i < ${n}; i++) {
          vec4 l = uLight[i];
          float r = length((p - l.xy) / l.zw), pool = smoothstep(1.0, 0.55, r) * (0.7 + 0.3 * exp(-r * r * 2.2));
          ${floor ? "" : `
          // 光束：從燈口往光圈張開，越遠越淡
          vec2 to = l.xy - uLamp[i]; float len = length(to), along = dot(p - uLamp[i], to / len) / len, off = abs(dot(p - uLamp[i], vec2(-to.y, to.x) / len));
          float w = mix(0.3, l.z * 0.86, along);
          float beam = smoothstep(w, w * 0.62, off) * smoothstep(0.0, 0.02, along) * smoothstep(1.0, 0.1, along) * mix(0.62, 0.3, smoothstep(0.0, 0.4, along));
          pool = 1.0 - (1.0 - pool) * (1.0 - beam);`}
          lit = 1.0 - (1.0 - lit) * (1.0 - pool * uOn[i]);
        }
        vec3 col = mix(uDark, uBright, lit);
        ${floor ? `
        // 木地板：一條一條，深淺差一點點，接縫細細一條
        float plank = floor(vP.x / 1.9), seam = abs(fract(vP.x / 1.9) - 0.5);
        col *= (0.94 + 0.1 * hash(vec2(plank, 3.0))) * (1.0 - 0.28 * smoothstep(0.486, 0.494, seam));` : ""}
        for (int i = 0; i < ${k}; i++) {
          vec4 s = uShade[i]; vec2 d = abs(p - s.xy) - s.zw;
          float gap = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
          col *= 1.0 - 0.6 * smoothstep(1.1, -0.35, gap);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (hash(gl_FragCoord.xy) - 0.5) / 160.0; // 暗部的漸層才不會一圈一圈
      }`,
  });
}

/** 把每個頂點的顏色寫進幾何 */
function tinted(geo, colorAt) {
  const p = geo.attributes.position, nor = geo.attributes.normal, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) colorAt({ x: p.getX(i), y: p.getY(i), z: p.getZ(i) }, new THREE.Vector3().fromBufferAttribute(nor, i)).toArray(out, i * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return geo;
}
const GOLD = ["#6d4516", "#c98f34", "#ffe3a1"].map((c) => new THREE.Color(c)), ABOVE = new THREE.Vector3(-0.22, 0.8, 0.56).normalize();
const gild = (n) => { const k = THREE.MathUtils.clamp(n.dot(ABOVE), 0, 1); return k < 0.5 ? GOLD[0].clone().lerp(GOLD[1], k * 2) : GOLD[1].clone().lerp(GOLD[2], k * 2 - 1); };
/** 斜接的金框：外緣、斜面、平面、往內收的斜面，四邊各自吃到上方的光 */
const PROFILE = [[0, 0], [0, 0.22], [0.13, 0.46], [0.31, 0.46], [0.42, 0.28], [GILT, 0.28], [GILT, 0.08]];
function frameGeometry(w, h) {
  const pos = [], nor = [];
  for (const [ox, oy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) for (let i = 1; i < PROFILE.length; i++) {
    const [d0, z0] = PROFILE[i - 1], [d1, z1] = PROFILE[i], n = new THREE.Vector3(ox * (z1 - z0), oy * (z1 - z0), d1 - d0).normalize();
    const at = (d, z, s) => (ox ? [ox * (w / 2 - d), -ox * s * (h / 2 - d), z] : [oy * s * (w / 2 - d), oy * (h / 2 - d), z]);
    for (const v of [at(d0, z0, -1), at(d1, z1, -1), at(d1, z1, 1), at(d0, z0, -1), at(d1, z1, 1), at(d0, z0, 1)]) { pos.push(...v); nor.push(n.x, n.y, n.z); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return tinted(geo, (_, n) => gild(n));
}

/** @param {boolean} tall 直的螢幕 */
export const introPlace = (tall) => (ctx) => {
  const { K, P, g, F, theme, still, redraw, picture } = ctx, { rows, lamps, gap, coins, view } = HANG[tall ? "tall" : "wide"], people = theme.people;
  const moving = [], add = (geo, mat, x = 0, y = 0, z = 0, to = g) => K.mesh(geo, mat, to, x, y, z);
  const flat = K.C.mat("#ffffff", { top: "#ffffff", right: "#ffffff", tint: 1, vertex: true, noShade: true });
  const paper = P.m("#fbf5e8", { top: "#fbf5e8", right: "#fbf5e8" }), iron = P.m("#2a2f3f", { top: "#4b5268", right: "#1d212e" }), glow = P.m("#fff1c9", { top: "#fff1c9", right: "#fff1c9", noShade: true });

  // ---------- 展品掛在哪 ----------
  const spot = new Map(MONEY.filter((v) => !isBill(v.value)).map(({ value }, i) => [value, [(i - 1.5) * coins, STAND]]));
  rows.forEach((row, i) => {
    const wides = row.map((v) => MM[v] * BILL + EDGE * 2), all = wides.reduce((a, b) => a + b, 0) + gap * (row.length - 1);
    let x = -all / 2; row.forEach((v, k) => { spot.set(v, [x + wides[k] / 2, FIRST + i * PITCH]); x += wides[k] + gap; });
  });
  const bills = rows.flat(), stands = [1, 5, 10, 50], half = (v) => (MM[v] * BILL) / 2 + EDGE, HALF = 2.2 + EDGE;
  const peak = FIRST + (rows.length - 1) * PITCH + HALF, LAMP_Y = peak + 1.45, LAMP_Z = WALL + 3.4;

  // ---------- 牆、地板、踢腳板 ----------
  const billOn = bills.map(() => (still ? 1 : 0)), coinOn = stands.map(() => (still ? 1 : 0)), navy = theme.palette["#3f6fc4"] ?? "#3f6fc4";
  const wall = add(new THREE.PlaneGeometry(160, 90), litMaterial({
    dark: level(navy, 0.013), bright: level(navy, 0.1).lerp(new THREE.Color("#ffdf9e"), 0.1), on: billOn,
    lights: bills.map((v) => [spot.get(v)[0], spot.get(v)[1] - 0.2, half(v) + 2.5, HALF + 2.1]), lamps: bills.map((_, i) => [lamps[i] * 1.03, LAMP_Y + 0.1]),
    shades: bills.map((v) => [spot.get(v)[0], spot.get(v)[1] - 0.75, half(v) - 0.25, HALF - 0.1]),
  }), 0, 45, WALL);
  const mates = tall ? [[-5.9, 16.6, 1, 0.6], [5.9, 16.6, 1, 0.6]] : [[-9.5, 11.4, 1, 0.6], [7.5, 11.4, 1, 0.6], [9.5, 11.2, 0.8, 0.5]];
  const ground = add(new THREE.PlaneGeometry(160, 60).rotateX(-UP), litMaterial({
    floor: true, dark: level("#8a5a3c", 0.02), bright: level("#d8a272", 0.36), on: coinOn,
    lights: stands.map((v) => [spot.get(v)[0], STAND_Z + 0.2, tall ? 3.7 : 5, 3.9]), lamps: stands.map(() => [0, 0]),
    shades: [...stands.map((v) => [spot.get(v)[0], STAND_Z - 0.5, 1.9, 1.5]), ...mates],
  }), 0, 0, WALL + 30);
  for (const o of [wall, ground]) { o.castShadow = o.receiveShadow = false; moving.push(o); }
  add(new THREE.BoxGeometry(160, 0.55, 0.22), P.m(`#${level(navy, 0.03).getHexString()}`), 0, 0.27, WALL + 0.11).castShadow = false;

  // ---------- 軌道燈 ----------
  add(new THREE.BoxGeometry(160, 0.26, 0.42), iron, 0, LAMP_Y + 1.35, LAMP_Z).castShadow = false;
  bills.forEach((v, i) => {
    const [x, y] = spot.get(v), head = new THREE.Group(); head.position.set(lamps[i], LAMP_Y + 0.35, LAMP_Z); g.add(head);
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3((x - lamps[i]) * 0.5, y - LAMP_Y - 1.5, WALL - LAMP_Z).normalize());
    for (const [r0, r1, h, mat, at] of [[0.44, 0.58, 1.3, iron, 0], [0.62, 0.62, 0.16, iron, -0.68]]) add(new THREE.CylinderGeometry(r0, r1, h, 24), mat, 0, at, 0, head).castShadow = false;
    add(new THREE.SphereGeometry(0.46, 20, 12).scale(1, 0.62, 1), glow, 0, -0.74, 0, head).castShadow = false;
    add(new THREE.CylinderGeometry(0.09, 0.09, 0.9, 10), iron, lamps[i], LAMP_Y + 0.9, LAMP_Z).castShadow = false;
  });

  // ---------- 展品 ----------
  const mint = moneyMint(ctx, { both: true }), pieces = new Map(), white = ["#fffdf6", "#efe4d0", "#cfc0a6", "#a8977c"].map((c) => new THREE.Color(c));
  /** 展台：頂面最亮，往下漸暗 */
  const plinth = (w, h, d) => tinted(new THREE.BoxGeometry(w, h, d), (p, n) => (n.y > 0.5 ? white[0].clone() : (Math.abs(n.x) > 0.5 ? white[2] : white[p.y > 0 ? 0 : 1]).clone().lerp(white[3], p.y > 0 ? 0 : 0.35)));
  for (const { value } of MONEY) {
    const [x, y] = spot.get(value), bill = isBill(value), z = bill ? WALL : STAND_Z, thin = bill ? NOTE_FLAT : 1;
    const scale = (MM[value] * (bill ? BILL : COIN)) / SIZE[value].w, w = SIZE[value].w * scale, h = SIZE[value].h * scale;
    // piece 是整件展品、pivot 繞直軸翻面；模型的面額那面朝前，先轉過來讓人像那面（正面）朝前
    const piece = new THREE.Group(), pivot = new THREE.Group(), money = mint.take(value); g.add(piece); piece.add(pivot); pivot.add(money); moving.push(piece);
    money.scale.set(scale, scale, scale * thin); money.rotation.y = PI; money.position.z = ((bill ? NOTE_THICK : COIN_THICK) * scale * thin) / 2;
    piece.position.set(x, bill ? y : STAND + 0.16 + h / 2, z);
    const tag = plate(`${value} 元`, bill ? 3.3 : 3, 1.06, picture, redraw), brass = tinted(new THREE.BoxGeometry(bill ? 3.6 : 3.3, 1.34, 0.14), (_, n) => gild(n));
    if (bill) {
      const W = w + EDGE * 2, H = h + EDGE * 2;
      add(new THREE.BoxGeometry(W - 0.3, H - 0.3, 0.1), paper, 0, 0, 0.05, piece); add(frameGeometry(W, H), flat, 0, 0, 0, piece);
      add(brass, flat, 0, -H / 2, 0.5, piece); tag.position.set(0, -H / 2, 0.58); piece.add(tag);
    } else {
      for (const [a, b, d, at] of [[3.9, STAND - 0.3, 2.9, STAND / 2 - 0.15], [4.3, 0.3, 3.3, STAND - 0.15]]) moving.push(add(plinth(a, b, d), flat, x, at, z));
      for (const s of [-1, 1]) moving.push(add(tinted(new THREE.BoxGeometry(0.4, 0.5, 0.8), (_, n) => gild(n)), flat, x + s * w * 0.3, STAND + 0.25, z));
      moving.push(add(brass, flat, x, STAND / 2 - 0.12, z + 1.5)); tag.position.set(x, STAND / 2 - 0.12, z + 1.58); g.add(tag); moving.push(tag);
    }
    pieces.set(value, { piece, pivot, w, h, bill, x, y: piece.position.y, z, at: 0, from: 0, to: 0, k: 1, lift: 0 });
  }

  // ---------- 看展的人：站在暗處，衣服壓暗一階 ----------
  const dim = (hex) => `#${new THREE.Color(hex).multiplyScalar(0.42).lerp(new THREE.Color(navy), 0.06).getHexString()}`;
  const guest = (at, turn, { coat, scarf, skin, cap, ...o }) => F.person(at, turn, { coat: dim(coat), scarf: dim(scarf), skin: dim(skin), cap: dim(cap), ...o });
  if (tall) {
    guest([-5.9, 0, 17], UP - 0.3, { coat: people.blue, scarf: people.red, skin: "#e2aa84", cap: people.yellow });
    guest([5.9, 0, 17], UP + 0.3, { coat: people.red, scarf: people.cream, skin: "#a66f4c", cap: people.forest });
  } else {
    guest([-9.5, 0, 11.6], UP - 0.3, { coat: people.blue, scarf: people.red, skin: "#e2aa84", cap: people.yellow });
    guest([7.5, 0, 11.6], UP + 0.3, { coat: people.red, scarf: people.cream, skin: "#a66f4c", cap: people.forest });
    guest([9.5, 0, 11.4], UP + 0.4, { coat: people.orange, scarf: people.forest, skin: "#a66f4c", cap: people.night, size: 0.74, pose: "up" });
  }

  // ---------- 鏡頭與按鈕 ----------
  // 全景的鏡頭不晃，疊在錢上的按鈕才按得準；sway 給一個趨近 0 的數，人照樣會動
  const shots = { all: { f: [0, (LAMP_Y - 0.9) / 2, 0], w: view, h: LAMP_Y + 2.9, el: tall ? 8 : 5, az: 0, sway: Number.MIN_VALUE } }, spots = [];
  for (const [value, p] of pieces) {
    const edge = p.bill ? EDGE : 0, low = p.bill ? p.y - p.h / 2 - edge - 0.7 : 0, high = p.y + p.h / 2 + edge, near = p.bill ? WALL + 0.5 : p.z;
    // 畫正對著看，框才是正的；硬幣從外側往下看，看得到厚度，後面也不會疊到畫框
    shots[value] = { f: [p.x, (low + high) / 2, near], w: p.w + (p.bill ? EDGE * 2 + 1.2 : 2), h: high - low + 0.9, el: p.bill ? 0 : 18, az: p.bill ? 0 : Math.sign(p.x) * 9 };
    const reach = Math.max(p.w / 2 + edge, 2);
    spots.push({ key: String(value), box: new THREE.Box3(new THREE.Vector3(p.x - reach, low, near), new THREE.Vector3(p.x + reach, high, near + 0.2)) });
  }

  const pose = (p) => {
    // 轉半圈要掃過半個寬：鈔票往前離開畫框、硬幣往上離開展台，轉完再放回去
    const out = Math.abs(Math.sin(p.at));
    p.pivot.rotation.y = p.at;
    if (p.bill) { p.piece.position.z = p.z + p.lift * 0.7; p.pivot.position.z = 0.14 + out * (p.w / 2 + 0.5); }
    else p.pivot.position.y = p.lift * 0.42 + out * 0.9;
  };
  for (const p of pieces.values()) pose(p);

  // 一進來燈一盞一盞亮；看某一件時別的燈轉暗，指到的那盞再亮一點
  const switches = [...bills.map((v, i) => [billOn, i, v]), ...stands.map((v, i) => [coinOn, i, v])];
  let state = { value: null, back: false, hover: null }, since = 0;
  const wanted = (v, i) => (since < 0.25 + i * 0.09 ? 0 : state.value === null ? (state.hover === v ? 1 : 0.88) : state.value === v ? 1 : 0.3);
  const dimmer = (dt) => {
    let busy = since < 0.25 + switches.length * 0.09;
    since += dt;
    switches.forEach(([on, i, v], order) => {
      const to = wanted(v, order);
      if (Math.abs(to - on[i]) < 0.004) return;
      on[i] = still ? to : on[i] + (to - on[i]) * (1 - Math.exp(-dt * 9)); busy = true;
    });
    return busy;
  };
  if (still) since = 9;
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
