// 城堡戰的 3D 場景：一個 WebGLRenderer、一台相機同時框住兩座島。
// 原型在 docs/specs/2026-12-06-quiz-cannon.md 提到的暫存區，這份是它搬進來的版本；
// 只播放 lib/cannon/game.ts 已經決定的結果（誰打誰、扣幾點、是不是強化彈或最後一發）。
import * as THREE from "three";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";

/**
 * 兩座城堡、地形、特效與運鏡，畫在呼叫端給的 scene 裡；renderer、相機與每幀迴圈由呼叫端負責。
 * 遊戲（createCannonEngine）與首頁的浮島（components/home/islands）共用這一份。
 * scene 的世界變換必須是單位矩陣：粒子、碎塊與牆腳暗部都直接用世界座標。
 *
 * @param {THREE.Object3D} scene
 * @param {{
 *   durability: number, reducedMotion: boolean, onCollapsed?: (side: number) => void,
 *   islandX?: number, plates?: boolean, meteor?: { height?: number, fall?: number },
 *   soil?: { red?: object, blue?: object }, onFlash?: (strength: number) => void,
 * }} options
 */
export function createBattlefield(scene, { durability, reducedMotion, onCollapsed, islandX = 15.5, plates = true, meteor, soil, onFlash }) {
  const V3 = THREE.Vector3;

  const TEAM = {
    red:  { stone:"#e6c08a", stoneTop:"#f5dcb0", roof:"#e2583a", roofTop:"#f07a52", soil:"#8a3b2f", band:"#b04c3a", deep:"#5f251e", flag:"#e0573b" },
    blue: { stone:"#d9d2e8", stoneTop:"#efebf7", roof:"#3f6fc4", roofTop:"#5d8ddb", soil:"#2a3f6e", band:"#3d5a96", deep:"#1c2a4c", flag:"#4a86c9" },
  };
  Object.assign(TEAM.red, soil?.red); Object.assign(TEAM.blue, soil?.blue);
  const P = { grass:"#5fae8c", grassTop:"#7cc6a3", door:"#4a3028", wood:"#a8744c", iron:"#3b4560", canopy:"#8e9ee0", canopyTop:"#b2bff2", trunk:"#9b6fc4",
    rock:"#c9bfe4", tuft:"#3f8f6e", path:"#ece5d3", plate:"#cbc1ad", ivy:"#4c9a68", ivyTop:"#6fbf88", gold:"#f2c14e" };
  const cfg = { hp:durability };

  // ---------- 材質：頂面／左面／右面三色（依這台相機看過去判斷）＋ 磚紋、裂痕、牆腳暗部、投影 ----------
  const VS = `
    #include <common>
    #include <shadowmap_pars_vertex>
    varying vec3 vNw; varying vec3 vNv; varying vec3 vW; varying vec3 vTint;
    void main(){
      mat4 m = modelMatrix;
      #ifdef USE_INSTANCING
        m = modelMatrix * instanceMatrix;
      #endif
      vec4 worldPosition = m * vec4(position, 1.0);
      vW = worldPosition.xyz;
      vNw = normalize(mat3(m) * normal);
      vec3 transformedNormal = normalize(mat3(viewMatrix) * vNw);
      vNv = transformedNormal;
      vTint = vec3(1.0);
      #ifdef USE_INSTANCING_COLOR
        vTint = instanceColor;
      #endif
      gl_Position = projectionMatrix * viewMatrix * worldPosition;
      #include <shadowmap_vertex>
    }`;
  const FS = `
    #include <common>
    #include <packing>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    #include <shadowmask_pars_fragment>
    uniform vec3 uTop, uLeft, uRight, uSideRight; uniform float uBrick, uAO, uAOBase, uCrack, uShade, uTint;
    varying vec3 vNw; varying vec3 vNv; varying vec3 vW; varying vec3 vTint;
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){
      vec3 n = normalize(vNw);
      // 左右面照原本視角的右方向分（固定在世界座標），正對鏡頭的面歸右面；照畫面座標或跟著運鏡轉，一動鏡頭顏色就會亂跳
      vec3 col = n.y > 0.55 ? uTop : (dot(n, uSideRight) < -0.05 ? uLeft : uRight);
      bool side = abs(n.y) < 0.55;
      vec2 fuv = abs(n.x) > abs(n.z) ? vec2(vW.z, vW.y) : vec2(vW.x, vW.y);
      if (uBrick > 0.5 && side) {
        // 磚紋：每排錯開的量、磚的長短、高低都不一樣；一片一片聚在一起，中間留空白的牆面
        vec2 uv = fuv * vec2(2.1, 4.3);
        uv.y += 0.16 * sin(uv.y * 1.9 + 0.7);
        float row = floor(uv.y);
        uv.x += h21(vec2(row, 3.7)) * 2.0;
        uv.x += 0.34 * sin(uv.x * 1.7 + row * 2.3);
        vec2 id = floor(uv), f = fract(uv);
        float pick = h21(id), patchy = h21(floor(id / vec2(3.0, 2.0)) + 9.1);
        if (pick + patchy * 0.6 > 0.95) {
          // 一條「下緣＋右緣」的線，轉角走圓弧、兩端是圓頭（q 換回世界單位，圓角才不會被拉扁）
          vec2 q = f / vec2(2.1, 4.3);
          float x0 = 0.045, x1 = 0.44, y0 = 0.024, R = 0.055, yt = (0.5 + 0.4 * pick) / 4.3;
          float d = q.x < x1 - R ? length(vec2(max(x0 - q.x, 0.0), q.y - y0))
            : q.y < y0 + R ? abs(length(q - vec2(x1 - R, y0 + R)) - R)
            : length(vec2(q.x - x1, max(q.y - yt, 0.0)));
          float l = 1.0 - smoothstep(0.012, 0.022, d);
          col *= 1.0 - 0.04 * step(0.6, h21(id + 4.2));
          col = mix(col, col * 0.82, l);
        }
      }
      // 石塊把 instanceColor 當「r＝明暗、b＝裂痕量」；粒子（uTint）則是真正的顏色，不畫裂痕
      float crack = uTint > 0.5 ? 0.0 : max(uCrack, 1.0 - vTint.b);
      if (crack > 0.01 && side) {
        vec2 c = fuv * vec2(1.6, 1.15);
        float zig = c.x + 0.22 * sin(c.y * 8.0 + floor(c.x) * 3.1) + 0.07 * sin(c.y * 21.0 + floor(c.x));
        float ln = abs(fract(zig) - 0.5);
        float id = h21(vec2(floor(zig), floor(c.y)));
        float w = 0.018 + 0.02 * crack;
        if (id < crack && ln < w && fract(c.y) > 0.12) col *= 0.55;
      }
      if (uAO > 0.5) col *= mix(0.78, 1.0, smoothstep(uAOBase, uAOBase + 1.0, vW.y));
      if (uShade > 0.5) { float sh = getShadowMask(); col = mix(col * vec3(0.64, 0.66, 0.82), col, sh); }
      gl_FragColor = vec4(uTint > 0.5 ? col * vTint : col * vTint.r, 1.0);
      #include <colorspace_fragment>
    }`;
  // 所有材質共用：鏡頭的水平右方向，每幀由 updateRig 更新
  const sideRight = { value:new THREE.Vector3(1, 0, 0) };
  function mat(hex, o = {}){
    const base = new THREE.Color(hex);
    const top = o.top ? new THREE.Color(o.top) : base.clone().offsetHSL(0, -0.03, 0.09);
    const right = o.right ? new THREE.Color(o.right) : base.clone().offsetHSL(0, 0.02, -0.11);
    const m = new THREE.ShaderMaterial({
      lights:true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, {
        uTop:{value:top}, uLeft:{value:base}, uRight:{value:right}, uBrick:{value:o.brick ? 1 : 0},
        uAO:{value:o.ao ? 1 : 0}, uAOBase:{value:o.ao || 0}, uCrack:{value:o.crack || 0}, uShade:{value:o.noShade ? 0 : 1}, uTint:{value:o.tint ? 1 : 0},
      }]),
      vertexShader:VS, fragmentShader:FS,
    });
    m.uniforms.uSideRight = sideRight;
    return m;
  }
  const CASTLE_BASE = 1.3 + 0.25*1.5;
  const M = {
    grass: mat(P.grass, { top:P.grassTop }), path: mat(P.path), door: mat(P.door, { right:"#39241e" }), wood: mat(P.wood), iron: mat(P.iron, { right:"#2c3449" }),
    canopy: mat(P.canopy, { top:P.canopyTop }), trunk: mat(P.trunk), rock: mat(P.rock), tuft: mat(P.tuft, { top:"#58a882" }),
    pink: mat("#f39ac2"), water: mat("#7fc4e8", { top:"#9fd6f2", noShade:true }), yellow: mat("#ffd25e"), ball: mat("#2c2f3a", { right:"#1f222b" }), ivy: mat(P.ivy, { top:P.ivyTop }), gold: mat(P.gold),
    fireR: mat("#ff6b2c", { top:"#ff9a4a", right:"#e44d1f", noShade:true }), fireO: mat("#ff9f2e", { top:"#ffc35c", right:"#f07f1c", noShade:true }),
    fireY: mat("#ffd84d", { top:"#fff08f", right:"#f6bb2a", noShade:true }), puff: mat("#ffffff", { top:"#ffffff", right:"#e4e0ee", noShade:true, tint:true }),
  };
  for (const k of ["red", "blue"]){
    const t = TEAM[k];
    t.M = {
      stone: mat(t.stone, { top:t.stoneTop, brick:1, ao:CASTLE_BASE }), stonePlain: mat(t.stone, { top:t.stoneTop, ao:CASTLE_BASE }),
      roof: mat(t.roof, { top:t.roofTop }), flag: mat(t.flag), soil: mat(t.soil, { right:t.soilRight }), band: mat(t.band, { right:t.bandRight }), deep: mat(t.deep, { right:t.deepRight }),
    };
  }

  function mesh(geo, m, parent, x = 0, y = 0, z = 0){
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o);
    o.castShadow = o.receiveShadow = true;
    return o;
  }
  function inst(geo, m, n, parent, colored = false){
    const im = new THREE.InstancedMesh(geo, m, n);
    im.castShadow = im.receiveShadow = true;
    if (colored) for (let i = 0; i < n; i++) im.setColorAt(i, new THREE.Color(1, 1, 1));
    parent.add(im); return im;
  }
  function slab(w, d, h, r){
    const s = new THREE.Shape(), x = -w/2, y = -d/2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
    s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return new THREE.ExtrudeGeometry(s, { depth:h, bevelEnabled:false, curveSegments:8 }).rotateX(-Math.PI/2);
  }
  // 圓角方塊。open 依序是 +x -x +y -y +z -z 哪幾面外露（1／0）：只有兩面都外露的稜才磨圓，
  // 跟鄰塊貼著的邊維持平整，牆面才不會一格一格出現溝
  const roundBoxes = new Map();
  function roundBox(w, h, d, r, open){
    const key = [w, h, d, r, open].join();
    if (roundBoxes.has(key)) return roundBoxes.get(key);
    const geo = new THREE.BoxGeometry(w, h, d, 5, 5, 5), pos = geo.attributes.position, nor = geo.attributes.normal;
    const half = [w/2, h/2, d/2], v = new V3(), n = new V3(), c = new V3();
    for (let i = 0; i < pos.count; i++){
      v.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i);
      for (let a = 0; a < 3; a++){
        const e = half[a], k = Math.min(r, e), x = [-e, -e + k/2, -e + k, e - k, e - k/2, e][Math.round((v.getComponent(a)/e/2 + 0.5)*5)];
        v.setComponent(a, x);
        c.setComponent(a, Math.max(-e + (open[a*2 + 1] === "1" ? k : 0), Math.min(e - (open[a*2] === "1" ? k : 0), x)));
      }
      const out = v.clone().sub(c);
      if (out.lengthSq() > 1e-8){
        out.normalize(); v.copy(c).addScaledVector(out, r);
        const face = [0, 1, 2].find(a => Math.abs(n.getComponent(a)) > 0.5);
        if (open[face*2 + (n.getComponent(face) > 0 ? 0 : 1)] === "1") nor.setXYZ(i, out.x, out.y, out.z);
      }
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    roundBoxes.set(key, geo); return geo;
  }
  // 門窗：貼在牆上（厚度沿 x），只磨正面看得到的四個角
  const pane = (t, h, w, r) => roundBox(t, h, w, r, "001111");
  // 任何凸的形狀（屋頂、圓塔、基座）磨圓角：每個頂點往內縮 r，換成一顆半徑 r 的小球，再包一層外殼。
  // flat：1 頂面、-1 底面不磨（屋頂跟柱子的交界要貼齊，磨圓會像有縫）
  function soft(geo, r = 0.08, flat = 0){
    const ball = new THREE.IcosahedronGeometry(r, 1).attributes.position, src = geo.attributes.position;
    const mid = (geo.computeBoundingBox(), geo.boundingBox.getCenter(new V3()));
    const corners = new Map(), points = new Map(), v = new V3();
    for (let i = 0; i < src.count; i++){ v.fromBufferAttribute(src, i); corners.set(v.toArray().map(x => x.toFixed(3)).join(), v.clone()); }
    for (const c of corners.values()){
      const inner = c.clone().sub(v.copy(c).sub(mid).setLength(r));
      const keep = flat && Math.abs(c.y - (flat > 0 ? geo.boundingBox.max.y : geo.boundingBox.min.y)) < 0.001;
      for (let i = 0; i < ball.count; i++){ const q = new V3().fromBufferAttribute(ball, i).add(inner); if (keep) q.y = c.y; points.set(q.toArray().map(x => x.toFixed(3)).join(), q); }
    }
    geo.dispose();
    return new ConvexGeometry([...points.values()]);
  }
  function mergeGeos(list){
    const pos = [], nor = [];
    for (const g0 of list){ const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); return g;
  }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), ONE_Q = new THREE.Quaternion(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), ONE_S = new V3(1, 1, 1);
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---------- 地形：兩層高台、雙層山丘、懸崖邊的突岩、池塘、小屋、砲台石台 ----------
  const ISL = { cx:islandX, w:24, d:20 };
  const LAYOUT = { castle:[-4.6, -0.5], cannon:[7.2, 3.2], ammo:[5.4, 5.2], pond:[5.6, -5.4], huts:[[10.2, -1.6, 0.3], [3.2, 7.8, -0.5], [10.6, 7.0, 0.9]] };
  const PLAT = 1.3;
  function terrainFor(flip){
    const f = flip ? -1 : 1;
    return [
      { x:-4.6, z:-0.5, w:12.8, d:13.8, h:0.6, r:1.4 },                 // 城堡下層台
      { x:-4.6, z:-0.5, w:11.0, d:12.0, h:PLAT, r:1.1 },                // 城堡上層台
      { x:1.2, z:-0.5, w:0.6, d:2.4, h:0.95, r:0.12, stone:true },      // 石階
      { x:1.95, z:-0.5, w:0.6, d:2.4, h:0.5, r:0.12, stone:true },
      { x:-10.0, z:-7.6*f, w:4.0, d:4.2, h:1.4, r:1.4 },                // 後方雙層丘
      { x:-10.3, z:-7.9*f, w:2.4, d:2.5, h:2.6, r:1.0 },
      { x:-9.8, z:7.8*f, w:4.2, d:3.2, h:0.9, r:1.2 },                  // 側邊矮丘
      { x:9.6, z:-6.6, w:4.4, d:3.6, h:0.7, r:1.4 },                    // 前方土堆
      { x:9.2, z:-6.9, w:2.2, d:1.8, h:1.3, r:0.8 },
      { x:LAYOUT.cannon[0], z:LAYOUT.cannon[1], w:4.0, d:4.0, h:0.28, r:0.6, stone:true }, // 砲台石台
    ];
  }
  function heightAt(tiers, x, z){
    if (Math.abs(x) > ISL.w/2 || Math.abs(z) > ISL.d/2) return null;
    let h = 0;
    for (const t of tiers) if (Math.abs(x - t.x) < t.w/2 - 0.05 && Math.abs(z - t.z) < t.d/2 - 0.05) h = Math.max(h, t.h);
    return h;
  }
  function makeIsland(side, tm){
    const g = new THREE.Group(); g.position.set(side*ISL.cx, 0, 0); g.rotation.y = side < 0 ? 0 : Math.PI; scene.add(g);
    const f = side > 0 ? -1 : 1;
    mesh(slab(24, 20, 0.6, 2.2), M.grass, g, 0, -0.6, 0);
    mesh(slab(23.6, 19.6, 0.35, 2.0), tm.M.band, g, 0, -0.95, 0);
    mesh(slab(23.6, 19.6, 3.2, 2.0), tm.M.soil, g, 0, -4.15, 0);
    mesh(slab(21.6, 17.6, 0.3, 1.8), tm.M.band, g, 0, -4.45, 0);
    mesh(slab(20.4, 16.4, 2.4, 1.6), tm.M.deep, g, 0, -6.85, 0);
    // 懸崖邊往外突出、比島面低的岩台，讓輪廓不是一個方塊
    for (const [x, z, w, d, top] of [[-12.6, 3.5*f, 3.2, 5.0, -1.3], [5.0, 10.7, 6.0, 2.8, -1.7], [12.7, -3.2, 2.8, 5.2, -1.1], [-3.5, -10.6, 5.2, 2.6, -1.5], [-12.4, -5.0*f, 2.4, 3.0, -2.4]]){
      mesh(slab(w, d, 0.4, 0.9), M.grass, g, x, top - 0.4, z);
      mesh(slab(w - 0.2, d - 0.2, 2.2, 0.8), tm.M.soil, g, x, top - 2.6, z);
    }
    const tiers = terrainFor(side > 0);
    for (const t of tiers){
      if (t.stone){ mesh(slab(t.w, t.d, t.h, t.r), M.path, g, t.x, 0, t.z); continue; }
      mesh(slab(t.w - 0.16, t.d - 0.16, Math.max(0.05, t.h - 0.3), Math.max(0.1, t.r - 0.08)), tm.M.soil, g, t.x, 0, t.z);
      mesh(slab(t.w, t.d, 0.3, t.r), M.grass, g, t.x, t.h - 0.3, t.z);
    }
    // 池塘
    mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.08, 28).scale(1.3, 1, 1), M.path, g, LAYOUT.pond[0], 0.02, LAYOUT.pond[1]);
    mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.1, 28).scale(1.3, 1, 1), M.water, g, LAYOUT.pond[0], 0.04, LAYOUT.pond[1]);
    // 小屋
    for (const [x, z, ry] of LAYOUT.huts){
      const h = new THREE.Group(); h.position.set(x, heightAt(tiers, x, z) ?? 0, z); h.rotation.y = ry; g.add(h);
      mesh(roundBox(1.6, 1.1, 1.3, 0.1, "110011"), tm.M.stonePlain, h, 0, 0.55, 0);
      // 三角柱屋頂：屋脊沿房子長邊（x），尖端朝上，底邊剛好壓在牆頂、兩側略出簷
      mesh(soft(new THREE.CylinderGeometry(0.92, 0.92, 1.8, 3).rotateZ(Math.PI/2).rotateX(-Math.PI/2).scale(1, 0.6, 1), 0.1, -1), tm.M.roof, h, 0, 1.1 + 0.92*0.5*0.6, 0);
      mesh(pane(0.06, 0.6, 0.38, 0.12), M.door, h, 0.81, 0.3, 0.1);
    }
    const spike = new THREE.ConeGeometry(1, 1, 7).rotateX(Math.PI);
    const sp = inst(spike, tm.M.deep, 6, g);
    [[-5, -3, 2.6, 4.6], [4, 3, 2.0, 3.6], [6.5, -4.6, 1.4, 2.6], [-7, 4.8, 1.3, 2.3], [0, -6, 1.1, 2.0], [8.5, 5.5, 1.0, 1.8]].forEach(([x, z, r, h], i) => { m4.compose(new V3(x, -6.85 - h/2, z), ONE_Q, new V3(r, h, r)); sp.setMatrixAt(i, m4); });
    if (plates){
      const plate = new THREE.Mesh(slab(25, 21, 0.01, 2.4), new THREE.MeshBasicMaterial({ color:P.plate }));
      plate.position.set(2.5, -16, 2.2); g.add(plate);
    }
    decorate(g, tiers, side > 0);
    return { g, tiers };
  }
  // 踏石路：砲台到小屋
  const PATH = [[LAYOUT.cannon[0] + 1.6, LAYOUT.cannon[1] - 1.4], [LAYOUT.huts[0][0] - 0.9, LAYOUT.huts[0][1]]];
  function nearPath(x, z, r){
    const a = new THREE.Vector2(...PATH[0]), ab = new THREE.Vector2(...PATH[1]).sub(a);
    const t = Math.max(0, Math.min(1, new THREE.Vector2(x - a.x, z - a.y).dot(ab) / ab.lengthSq()));
    return Math.hypot(x - (a.x + ab.x*t), z - (a.y + ab.y*t)) < r;
  }
  function free(x, z){
    const [cx, cz] = LAYOUT.castle, [nx, nz] = LAYOUT.cannon;
    if (x > cx - 4.8 && x < cx + 4.8 && z > cz - 5.6 && z < cz + 5.6) return false;
    if (Math.abs(x - nx) < 2.3 && Math.abs(z - nz) < 2.3) return false;
    if (Math.hypot(x - LAYOUT.pond[0], z - LAYOUT.pond[1]) < 2.9) return false;
    if (LAYOUT.huts.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 1.5)) return false;
    if (Math.hypot(x - LAYOUT.ammo[0] - 0.3, z - LAYOUT.ammo[1]) < 0.9) return false;
    if (x > 0.8 && x < 2.4 && Math.abs(z - cz) < 1.3) return false;
    if (nearPath(x, z, 0.7)) return false;
    return true;
  }
  // 樹只留一部分，島上不要太擠
  const KEEP_TREES = new Set([0, 3, 5, 9, 12, 14, 16]);
  function decorate(g, tiers, flip){
    const f = flip ? -1 : 1;
    const trees = [[-10.6,-8.2*f,1.25],[-8.6,-6.6*f,1.0],[-11.0,-5.3*f,0.9],[-11.0,0.5*f,1.1],[-10.9,3.2*f,1.0],[-10.0,7.8*f,1.3],[-7.6,8.7*f,0.95],[-4.2,8.6*f,1.05],[-1.0,8.8,0.9],
      [9.6,-6.8,1.15],[11.0,-5.0,0.9],[7.4,-8.6,1.0],[3.0,-8.8,0.9],[0.4,-8.6,1.1],[11.2,2.4,0.85],[11.0,9.0,0.8],[6.0,8.8,0.95],[-1.8,-8.4*f,0.85],[-6.0,-8.7*f,1.0]];
    const can = inst(new THREE.SphereGeometry(0.85, 22, 16), M.canopy, trees.length, g);
    const tr = inst(new THREE.CylinderGeometry(0.13, 0.19, 1.0, 10).translate(0, 0.5, 0), M.trunk, trees.length, g);
    trees.forEach(([x, z, s], i) => {
      if (!KEEP_TREES.has(i)){ m4.compose(new V3(), ONE_Q, new V3(0, 0, 0)); tr.setMatrixAt(i, m4); can.setMatrixAt(i, m4); return; }
      const y = heightAt(tiers, x, z) ?? 0;
      m4.compose(new V3(x, y, z), ONE_Q, new V3(s, s, s)); tr.setMatrixAt(i, m4);
      m4.compose(new V3(x, y + 1.5*s, z), ONE_Q, new V3(s, s*0.92, s)); can.setMatrixAt(i, m4);
    });
    const rocks = [[11.2,-0.4,0.6],[-6.8,-9.0*f,0.5],[2.2,-7.6,0.55],[11.0,5.0,0.5],[-11.2,-2.0*f,0.55],[-3.0,9.2*f,0.45],[8.2,9.0,0.5]];
    const rk = inst(new THREE.DodecahedronGeometry(0.5, 0), M.rock, rocks.length, g);
    rocks.forEach(([x, z, s], i) => { m4.compose(new V3(x, (heightAt(tiers, x, z) ?? 0) + s*0.35, z), q4.setFromEuler(new THREE.Euler(0.3, i, 0.2)), new V3(s*1.4, s, s*1.1)); rk.setMatrixAt(i, m4); });
    const st = inst(new THREE.CylinderGeometry(0.36, 0.4, 0.08, 12), M.path, 2, g);
    const [a, b] = PATH;
    for (let i = 0; i < 2; i++){ const t = (i + 0.5) / 2; m4.compose(new V3(a[0] + (b[0]-a[0])*t, 0.04, a[1] + (b[1]-a[1])*t), ONE_Q, new V3(0.95, 1, 0.95)); st.setMatrixAt(i, m4); }
    const tuftGeo = mergeGeos([-0.38, 0, 0.38].map(a => new THREE.BoxGeometry(0.07, 0.36, 0.07).translate(0, 0.18, 0).rotateZ(a)));
    const tu = new THREE.InstancedMesh(tuftGeo, M.tuft, 40); g.add(tu);
    const pk = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), M.pink, 12); g.add(pk);
    const ye = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), M.yellow, 12); g.add(ye);
    const reed = new THREE.InstancedMesh(tuftGeo, M.tuft, 10); g.add(reed);
    const place = (im, n, dy, sc) => { for (let i = 0, k = 0; i < n && k < 3000; k++){ const x = (rnd()*2-1)*11.3, z = (rnd()*2-1)*9.3; if (!free(x, z)) continue; const y = heightAt(tiers, x, z) ?? 0; m4.compose(new V3(x, y + dy, z), q4.setFromEuler(new THREE.Euler(0, rnd()*3, 0)), new V3(1, sc ? 0.7 + rnd()*0.6 : 1, 1)); im.setMatrixAt(i++, m4); } };
    place(tu, 40, 0, true); place(pk, 12, 0.1); place(ye, 12, 0.1);
    for (let i = 0; i < 10; i++){ const a = i/10*6.28; m4.compose(new V3(LAYOUT.pond[0] + Math.cos(a)*2.55, 0, LAYOUT.pond[1] + Math.sin(a)*2.0), ONE_Q, new V3(1.3, 1.6 + (i % 3)*0.3, 1.3)); reed.setMatrixAt(i, m4); }
    const ammo = inst(new THREE.SphereGeometry(0.4, 14, 10), M.ball, 6, g);
    [[0,0.4,0],[0.8,0.4,0],[1.6,0.4,0],[0.4,0.4,0.7],[1.2,0.4,0.7],[0.8,1.05,0.3]].forEach(([x,y,z], i) => { m4.compose(new V3(LAYOUT.ammo[0] + x, y, LAYOUT.ammo[1] + z), ONE_Q, ONE_S); ammo.setMatrixAt(i, m4); });
  }

  // ---------- 砲台 ----------
  const barrelGeo = new THREE.LatheGeometry([[0,0],[0.44,0],[0.48,0.16],[0.35,0.32],[0.3,1.7],[0.39,1.76],[0.39,2.0],[0.24,2.0],[0.24,1.9],[0,1.9]].map(([x,y]) => new THREE.Vector2(x,y)), 22).translate(0, -0.6, 0);
  const wheelGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.22, 20).rotateX(Math.PI/2);
  const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10).rotateX(Math.PI/2);
  const ringGeo = new THREE.TorusGeometry(0.34, 0.09, 8, 20).rotateX(Math.PI/2);
  function makeCannon(island, tm){
    const g = new THREE.Group(); g.position.set(LAYOUT.cannon[0], 0.28, LAYOUT.cannon[1]); g.scale.setScalar(1.45); island.add(g);
    mesh(new THREE.BoxGeometry(1.9, 0.45, 1.05), M.wood, g, -0.2, 0.65, 0);
    const pivot = new THREE.Group(); pivot.position.set(0.1, 1.05, 0); g.add(pivot);
    const barrel = mesh(barrelGeo, M.iron, pivot); barrel.rotation.z = -Math.PI/2 + 0.5;
    mesh(ringGeo, tm.M.flag, barrel, 0, 1.05, 0);
    for (const z of [-0.72, 0.72]){ mesh(wheelGeo, M.wood, g, 0.15, 0.62, z); mesh(hubGeo, M.iron, g, 0.15, 0.62, z); }
    return { g, barrel, kick:0 };
  }

  // ---------- 城堡：兩種造型，都由有支撐關係的積木拼成 ----------
  const BK = 0.7, Y0 = 0.25;
  const GEO = {
    box: new THREE.BoxGeometry(BK, BK, BK), mer: new THREE.BoxGeometry(0.3, 0.3, 0.3),
    seg: soft(new THREE.CylinderGeometry(0.52, 0.56, BK, 18), 0.06, 1), segS: soft(new THREE.CylinderGeometry(0.42, 0.45, BK, 16), 0.06, 1),
    wedge: new THREE.BoxGeometry(0.44, BK, 0.8), core: new THREE.CylinderGeometry(0.62, 0.62, BK, 14),
  };
  const poleGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.2, 6), flagGeo = new THREE.BoxGeometry(0.7, 0.42, 0.06).translate(0.35, 0, 0);
  const slitGeo = pane(0.06, 0.4, 0.16, 0.07), bannerGeo = new THREE.BoxGeometry(0.05, 1.0, 0.46), rodGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.62, 6).rotateX(Math.PI/2);
  // 每株藤蔓長得不一樣：h 高度、w 往兩旁散多開、lean 往哪邊歪、fork 從幾成高的地方分枝（0 不分）。
  // 主莖彎著往上爬，葉子沿著莖長，底下密、越上面越疏越小。重蓋城堡時沿用同一份
  const ivies = new Map();
  function ivyGeo(seed, h, w, lean = 0, fork = 0){
    if (ivies.has(seed)) return ivies.get(seed);
    const parts = []; let s = seed * 7919; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    r(); const bend = 0.05 + r()*0.07, phase = r()*6.28, waves = 2.2 + r()*1.8;
    const stem = (k) => lean*k + bend*(Math.sin(k*waves + phase) - Math.sin(phase));
    function grow(x0, y0, tall, side, leaves){
      const at = (k) => [x0 + (side ? side*k*w*1.1 : stem(k)), y0 + k*tall];
      for (let i = 0; i < 5; i++){
        const [x1, y1] = at(i/5), [x2, y2] = at((i + 1)/5);
        parts.push(new THREE.BoxGeometry(0.04, Math.hypot(x2 - x1, y2 - y1) + 0.03, 0.03).rotateZ(Math.atan2(x1 - x2, y2 - y1)).translate((x1 + x2)/2, (y1 + y2)/2, 0));
      }
      for (let i = 0; i < leaves; i++){
        const k = side ? (i + r())/leaves : ((i + r())/leaves) ** 1.35, [x, y] = at(k), spread = side ? 0.12 : w*(1 - k*0.65);
        parts.push(new THREE.IcosahedronGeometry((0.09 + r()*0.1) * (1 - k*0.3), 0).rotateZ(r()*3).scale(1, 0.9, 0.55).translate(x + (r() - 0.5)*2*spread, y + 0.04, 0.02));
      }
    }
    grow(0, 0, h, 0, Math.round(7 + h*w*26));
    if (fork) grow(stem(fork), h*fork, h*0.3, lean > 0 ? -1 : 1, 5);
    const geo = mergeGeos(parts); ivies.set(seed, geo); return geo;
  }
  const flags = [];
  function addFlag(parent, tm, y){
    mesh(poleGeo, M.iron, parent, 0, y + 0.6, 0);
    flags.push(mesh(flagGeo, tm.M.flag, parent, 0, y + 1.0, 0));
  }
  // 每塊：{ g:幾何, p:位置, ry, key, sup:支撐它的 key }
  function redDesign(){
    const B = [], A = [];
    for (let iy = 0; iy < 6; iy++) for (let ix = -1; ix <= 1; ix++) for (let iz = -1; iz <= 1; iz++) B.push({ g:"box", p:[-0.55 + ix*BK, Y0 + BK/2 + iy*BK, iz*BK], key:`k${ix}_${iz}:${iy}`, sup: iy ? `k${ix}_${iz}:${iy-1}` : null });
    for (let iy = 0; iy < 3; iy++) for (let iz = -3; iz <= 3; iz++) if (!(iz === 0 && iy < 2)) B.push({ g:"box", p:[1.2, Y0 + BK/2 + iy*BK, iz*BK], key:`w${iz}:${iy}`, sup: iy ? (iz === 0 && iy === 2 ? null : `w${iz}:${iy-1}`) : null, sups: iz === 0 && iy === 2 ? ["w-1:1", "w1:1"] : null });
    for (const [a, b] of [[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]]) B.push({ g:"mer", p:[-0.55 + a*0.9, Y0 + 6*BK + 0.15, b*0.9], sup:`k${a}_${b}:5` });
    for (const iz of [-3, -1, 1, 3]) B.push({ g:"mer", p:[1.2, Y0 + 3*BK + 0.15, iz*BK], sup:`w${iz}:2` });
    for (const s of [-1, 1]) for (let iy = 0; iy < 5; iy++) B.push({ g:"seg", p:[1.2, Y0 + BK/2 + iy*BK, s*2.75], key:`t${s}:${iy}`, sup: iy ? `t${s}:${iy-1}` : null });
    A.push({ kind:"roof", geo:soft(new THREE.ConeGeometry(1.45, 1.7, 4).rotateY(Math.PI/4), 0.08, -1), p:[-0.55, Y0 + 6*BK + 0.85, 0], sups:[-1,0,1].flatMap(a => [-1,0,1].map(b => `k${a}_${b}:5`)), need:7, flag:0.55, key:"roofK" });
    for (const s of [-1, 1]){
      A.push({ kind:"stonePlain", geo:soft(new THREE.CylinderGeometry(0.68, 0.68, 0.3, 18), 0.08, 1), p:[1.2, Y0 + 5*BK + 0.15, s*2.75], sups:[`t${s}:4`], key:`rim${s}` });
      A.push({ kind:"roof", geo:soft(new THREE.ConeGeometry(0.8, 1.3, 18), 0.08, -1), p:[1.2, Y0 + 5*BK + 0.95, s*2.75], sups:[`rim${s}`], flag:0.4 });
    }
    A.push({ kind:"door", geo:pane(0.12, 2*BK - 0.06, BK - 0.08, 0.14), p:[1.0, Y0 + BK, 0], sups:["w0:2"] });
    for (const [iy, iz] of [[2,-1],[2,1],[4,0],[4,-1]]) A.push({ kind:"door", geo:slitGeo, p:[-0.55 + 1.5*BK + 0.01, Y0 + BK/2 + iy*BK, iz*BK], sups:[`k1_${iz}:${iy}`] });
    for (const [iy, ix] of [[3,-1],[3,1],[1,0]]) A.push({ kind:"door", geo:slitGeo, p:[-0.55 + ix*BK, Y0 + BK/2 + iy*BK, 1.5*BK + 0.01], ry:Math.PI/2, sups:[`k${ix}_1:${iy}`] });
    A.push({ kind:"flag", geo:bannerGeo, p:[-0.55 + 1.5*BK + 0.04, Y0 + 4.1*BK, 0.0], sups:["k1_0:4"] });
    A.push({ kind:"gold", geo:rodGeo, p:[-0.55 + 1.5*BK + 0.05, Y0 + 4.1*BK + 0.52, 0], sups:["k1_0:4"] });
    A.push({ kind:"ivy", geo:ivyGeo(1, 1.25, 0.32, 0.12), p:[1.2 + BK/2 + 0.01, Y0, -1.45], ry:Math.PI/2, sups:["w-2:0"] });
    A.push({ kind:"ivy", geo:ivyGeo(2, 2.6, 0.26, -0.2, 0.45), p:[-0.85, Y0, 1.5*BK + 0.01], sups:["k-1_1:0"] });
    A.push({ kind:"ivy", geo:ivyGeo(3, 1.75, 0.2, -0.18, 0.5), p:[1.2 + BK/2 + 0.01, Y0, 2.0], ry:Math.PI/2, sups:["w3:0"] });
    for (let iy = 0; iy < 2; iy++) for (let iz = -2; iz <= 2; iz++) for (const hx of [-2.0, -2.0 + BK]) if (hx < -1.5 || Math.abs(iz) === 2) B.push({ g:"box", p:[hx, Y0 + BK/2 + iy*BK, iz*BK], key:`h${hx}_${iz}:${iy}`, sup: iy ? `h${hx}_${iz}:${iy-1}` : null });
    A.push({ kind:"roof", geo:soft(new THREE.CylinderGeometry(0.62, 0.62, 5*BK + 0.2, 3).rotateX(Math.PI/2).rotateZ(Math.PI).scale(1.15, 1, 1), 0.08, -1), p:[-2.0, Y0 + 2*BK + 0.3, 0], sups:[-2,-1,0,1,2].map(iz => `h-2_${iz}:1`), need:3 });
    for (const iz of [-1, 1]) A.push({ kind:"door", geo:slitGeo, p:[-2.0 - BK/2 - 0.01, Y0 + BK*1.5, iz*BK], sups:[`h-2_${iz}:1`] });
    for (const [a, b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      A.push({ kind:"stonePlain", geo:soft(new THREE.CylinderGeometry(0.26, 0.18, 0.9, 12), 0.08, 1), p:[-0.55 + a*1.12, Y0 + 5.6*BK, b*1.12], sups:[`k${a}_${b}:5`], key:`bz${a}${b}` });
      A.push({ kind:"roof", geo:soft(new THREE.ConeGeometry(0.3, 0.55, 12), 0.08, -1), p:[-0.55 + a*1.12, Y0 + 5.6*BK + 0.72, b*1.12], sups:[`bz${a}${b}`] });
    }
    A.push({ kind:"ivy", geo:ivyGeo(4, 1.1, 0.34, 0.1), p:[-2.0 - BK/2 - 0.01, Y0, 1.0], ry:-Math.PI/2, sups:["h-2_1:0"] });
    for (const s of [-1, 1]){
      for (let iy = 0; iy < 4; iy++) B.push({ g:"seg", p:[-2.5, Y0 + BK/2 + iy*BK, s*2.75], key:`tb${s}:${iy}`, sup: iy ? `tb${s}:${iy-1}` : null });
      A.push({ kind:"stonePlain", geo:soft(new THREE.CylinderGeometry(0.66, 0.66, 0.28, 18), 0.08, 1), p:[-2.5, Y0 + 4*BK + 0.14, s*2.75], sups:[`tb${s}:3`], key:`rimb${s}` });
      A.push({ kind:"roof", geo:soft(new THREE.ConeGeometry(0.78, 1.25, 18), 0.08, -1), p:[-2.5, Y0 + 4*BK + 0.9, s*2.75], sups:[`rimb${s}`] });
      for (const [i, x] of [-1.85, -1.15, -0.45, 0.25].entries()) for (let iy = 0; iy < 2; iy++){
        B.push({ g:"box", p:[x, Y0 + BK/2 + iy*BK, s*2.75], key:`sw${s}_${i}:${iy}`, sup: iy ? `sw${s}_${i}:${iy-1}` : null });
        if (iy === 1 && i % 2 === 0) B.push({ g:"mer", p:[x, Y0 + 2*BK + 0.15, s*2.75], sup:`sw${s}_${i}:1` });
      }
      for (let iy = 0; iy < 3; iy++) B.push({ g:"box", p:[2.35, Y0 + BK/2 + iy*BK, s*0.85], key:`bb${s}:${iy}`, sup: iy ? `bb${s}:${iy-1}` : null });
      A.push({ kind:"roof", geo:soft(new THREE.ConeGeometry(0.58, 0.9, 4).rotateY(Math.PI/4), 0.08, -1), p:[2.35, Y0 + 3*BK + 0.45, s*0.85], sups:[`bb${s}:2`], flag: s < 0 ? 0.35 : undefined });
      A.push({ kind:"door", geo:slitGeo, p:[2.35 + BK/2 + 0.01, Y0 + BK*1.5, s*0.85], sups:[`bb${s}:1`] });
    }
    A.push({ kind:"ivy", geo:ivyGeo(5, 0.8, 0.5, 0.15), p:[-1.15, Y0, 2.75 + BK/2 + 0.01], sups:["sw1_1:0"] });
    A.push({ kind:"ivy", geo:ivyGeo(6, 1.0, 0.24, -0.05), p:[2.35 + BK/2 + 0.01, Y0, -0.85], ry:Math.PI/2, sups:["bb-1:0"] });
    return { blocks:B, attaches:A, base:{ w:6.0, d:6.9, x:-0.2, z:0 }, targets:[
      { p:[1.2, 2.4, -1.4], r:0.8 }, { p:[1.2, 3.9, 2.75], r:1.0 }, { p:[0.1, 3.8, 0.7], r:0.9 }, { p:[1.2, 0.9, 1.4], r:0.85 },
      { p:[1.2, 2.0, -2.75], r:1.3 }, { p:[-0.2, 4.6, -0.4], r:1.1 }, { p:[0.1, 2.0, -0.7], r:1.0 },
    ] };
  }
  function blueDesign(){
    const B = [], A = [], DX = -0.45;
    for (let iy = 0; iy < 7; iy++){
      for (let i = 0; i < 8; i++){ const a = i*Math.PI/4 + Math.PI/8; B.push({ g:"wedge", p:[DX + Math.cos(a)*0.98, Y0 + BK/2 + iy*BK, Math.sin(a)*0.98], ry:-a, key:`d${i}:${iy}`, sup: iy ? `d${i}:${iy-1}` : null }); }
      B.push({ g:"core", p:[DX, Y0 + BK/2 + iy*BK, 0], key:`c:${iy}`, sup: iy ? `c:${iy-1}` : null });
    }
    for (let i = 0; i < 8; i++){ const a = i*Math.PI/4 + Math.PI/8; B.push({ g:"mer", p:[DX + Math.cos(a)*1.02, Y0 + 7*BK + 0.15, Math.sin(a)*1.02], sup:`d${i}:6` }); }
    for (let iy = 0; iy < 3; iy++) for (let iz = -1; iz <= 1; iz++) if (!(iz === 0 && iy < 2)) B.push({ g:"box", p:[1.5, Y0 + BK/2 + iy*BK, iz*BK], key:`g${iz}:${iy}`, sup: iy && !(iz === 0) ? `g${iz}:${iy-1}` : null, sups: iz === 0 && iy === 2 ? ["g-1:1", "g1:1"] : null });
    for (const s of [-1, 1]) for (let iy = 0; iy < 5; iy++) B.push({ g:"box", p:[1.5, Y0 + BK/2 + iy*BK, s*2*BK], key:`q${s}:${iy}`, sup: iy ? `q${s}:${iy-1}` : null });
    for (let iy = 0; iy < 7; iy++) B.push({ g:"segS", p:[-2.05, Y0 + BK/2 + iy*BK, 1.55], key:`b:${iy}`, sup: iy ? `b:${iy-1}` : null });
    for (let iy = 0; iy < 3; iy++) B.push({ g:"box", p:[-1.55 + 0.2, Y0 + BK/2 + iy*BK, 1.55 - 0.45], key:`l:${iy}`, sup: iy ? `l:${iy-1}` : null }); // 背塔與主塔間的矮牆
    A.push({ kind:"roof", geo:soft(new THREE.ConeGeometry(1.32, 2.5, 18), 0.08, -1), p:[DX, Y0 + 7*BK + 1.25, 0], sups:Array.from({ length:8 }, (_, i) => `d${i}:6`), need:5, flag:1.15, key:"roofD" });
    for (const s of [-1, 1]) A.push({ kind:"roof", geo:soft(new THREE.ConeGeometry(0.6, 1.15, 4).rotateY(Math.PI/4), 0.08, -1), p:[1.5, Y0 + 5*BK + 0.57, s*2*BK], sups:[`q${s}:4`], flag:0.45 });
    A.push({ kind:"stonePlain", geo:soft(new THREE.CylinderGeometry(0.55, 0.55, 0.26, 16), 0.08, 1), p:[-2.05, Y0 + 7*BK + 0.13, 1.55], sups:["b:6"], key:"rimB" });
    A.push({ kind:"roof", geo:soft(new THREE.ConeGeometry(0.62, 1.4, 16), 0.08, -1), p:[-2.05, Y0 + 7*BK + 0.95, 1.55], sups:["rimB"], flag:0.5 });
    A.push({ kind:"door", geo:pane(0.12, 2*BK - 0.06, BK - 0.08, 0.14), p:[1.3, Y0 + BK, 0], sups:["g0:2"] });
    for (const iy of [2, 4, 5]) A.push({ kind:"door", geo:slitGeo, p:[DX + 0.98 + 0.23, Y0 + BK/2 + iy*BK, iy === 4 ? 0.32 : -0.32], ry:0, sups:[`d${iy === 4 ? 0 : 7}:${iy}`] });
    for (const iy of [3, 5]) A.push({ kind:"door", geo:slitGeo, p:[-2.05 + 0.44, Y0 + BK/2 + iy*BK, 1.55], sups:[`b:${iy}`] });
    A.push({ kind:"flag", geo:bannerGeo, p:[1.5 + BK/2 + 0.04, Y0 + 2.5*BK - 0.15, 0], sups:["g0:2"] });
    A.push({ kind:"gold", geo:rodGeo, p:[1.5 + BK/2 + 0.05, Y0 + 2.5*BK + 0.37, 0], sups:["g0:2"] });
    A.push({ kind:"ivy", geo:ivyGeo(7, 2.3, 0.2, 0.1, 0.4), p:[1.5 + BK/2 + 0.01, Y0, -2*BK], ry:Math.PI/2, sups:["q-1:0"] });
    A.push({ kind:"ivy", geo:ivyGeo(8, 1.5, 0.3, -0.15), p:[DX - 0.2, Y0, 1.05], sups:["d2:0"] });
    A.push({ kind:"ivy", geo:ivyGeo(9, 2.9, 0.16, 0.08, 0.6), p:[-2.05 + 0.46, Y0, 1.55], ry:Math.PI/2, sups:["b:0"] });
    for (let iy = 0; iy < 5; iy++) B.push({ g:"segS", p:[-2.05, Y0 + BK/2 + iy*BK, -1.45], key:`b2:${iy}`, sup: iy ? `b2:${iy-1}` : null });
    for (let iy = 0; iy < 2; iy++) for (const z of [-0.6, 0.25]) B.push({ g:"box", p:[-2.15, Y0 + BK/2 + iy*BK, z], key:`m${z}:${iy}`, sup: iy ? `m${z}:${iy-1}` : null });
    A.push({ kind:"stonePlain", geo:soft(new THREE.CylinderGeometry(0.55, 0.55, 0.26, 16), 0.08, 1), p:[-2.05, Y0 + 5*BK + 0.13, -1.45], sups:["b2:4"], key:"rimB2" });
    A.push({ kind:"roof", geo:soft(new THREE.ConeGeometry(0.62, 1.2, 16), 0.08, -1), p:[-2.05, Y0 + 5*BK + 0.86, -1.45], sups:["rimB2"], flag:0.45 });
    for (let i = 0; i < 4; i++){ const a = i*Math.PI/2 + Math.PI/4;
      A.push({ kind:"stonePlain", geo:soft(new THREE.CylinderGeometry(0.24, 0.16, 0.8, 12), 0.08, 1), p:[DX + Math.cos(a)*1.25, Y0 + 6.4*BK, Math.sin(a)*1.25], sups:[`d${i*2}:6`], key:`bt${i}` });
      A.push({ kind:"roof", geo:soft(new THREE.ConeGeometry(0.28, 0.5, 12), 0.08, -1), p:[DX + Math.cos(a)*1.25, Y0 + 6.4*BK + 0.65, Math.sin(a)*1.25], sups:[`bt${i}`] }); }
    A.push({ kind:"ivy", geo:ivyGeo(10, 1.2, 0.2, -0.08), p:[-2.05 + 0.46, Y0, -1.45], ry:Math.PI/2, sups:["b2:0"] });
    for (const s of [-1, 1]){
      for (const [i, x] of [0.85, 0.15, -0.55].entries()) for (let iy = 0; iy < 2; iy++){
        B.push({ g:"box", p:[x, Y0 + BK/2 + iy*BK, s*2.3], key:`cw${s}_${i}:${iy}`, sup: iy ? `cw${s}_${i}:${iy-1}` : null });
        if (iy === 1) B.push({ g:"mer", p:[x, Y0 + 2*BK + 0.15, s*2.3], sup:`cw${s}_${i}:1` });
      }
      for (let iy = 0; iy < 4; iy++) B.push({ g:"segS", p:[1.65, Y0 + BK/2 + iy*BK, s*2.45], key:`ct${s}:${iy}`, sup: iy ? `ct${s}:${iy-1}` : null });
      A.push({ kind:"roof", geo:soft(new THREE.ConeGeometry(0.56, 1.3, 16), 0.08, -1), p:[1.65, Y0 + 4*BK + 0.65, s*2.45], sups:[`ct${s}:3`], flag: s > 0 ? 0.55 : undefined });
      A.push({ kind:"door", geo:slitGeo, p:[1.65 + 0.44, Y0 + BK*2.5, s*2.45], sups:[`ct${s}:2`] });
    }
    for (let iy = 0; iy < 2; iy++) for (const x of [-1.25, -0.55]) B.push({ g:"box", p:[x, Y0 + BK/2 + iy*BK, -2.3 + 0.7], key:`ch${x}:${iy}`, sup: iy ? `ch${x}:${iy-1}` : null }); // 側邊小禮拜堂
    A.push({ kind:"roof", geo:soft(new THREE.CylinderGeometry(0.55, 0.55, 1.5, 3).rotateZ(Math.PI/2).rotateX(Math.PI/2).rotateY(Math.PI/2).scale(1, 0.9, 1.1), 0.08, -1), p:[-0.9, Y0 + 2*BK + 0.25, -1.6], sups:["ch-1.25:1", "ch-0.55:1"] });
    A.push({ kind:"ivy", geo:ivyGeo(11, 0.9, 0.48, -0.2), p:[0.15, Y0, 2.3 + BK/2 + 0.01], sups:["cw1_1:0"] });
    A.push({ kind:"ivy", geo:ivyGeo(12, 0.85, 0.26, 0.06), p:[1.65 + 0.46, Y0, -2.45], ry:Math.PI/2, sups:["ct-1:0"] });
    return { blocks:B, attaches:A, base:{ w:5.5, d:6.2, x:-0.5, z:0 }, targets:[
      { p:[1.5, 3.7, 1.4], r:0.8 }, { p:[1.5, 1.7, 0], r:0.8 }, { p:[0.55, 4.3, 0.4], r:0.85 }, { p:[-2.05, 3.4, 1.55], r:0.9 },
      { p:[1.5, 2.1, -1.4], r:1.0 }, { p:[-0.45, 5.2, 0], r:1.2 }, { p:[0.45, 1.6, -0.4], r:1.0 },
    ] };
  }
  let castleSeq = 0;
  function makeCastle(team, hp){
    const tm = team.tm, island = team.island.g, design = team.side < 0 ? redDesign() : blueDesign();
    const root = new THREE.Group(); root.position.set(LAYOUT.castle[0], PLAT, LAYOUT.castle[1]); root.scale.setScalar(1.5); island.add(root);
    const c = { root, pieces:[], step:0, reserved:0, hp, done:false, emitters:[], fires:[], id: ++castleSeq };
    mesh(soft(slab(design.base.w, design.base.d, Y0, 0.45), 0.09), tm.M.stonePlain, root, design.base.x, 0, design.base.z);
    const byKey = new Map(), groups = new Map();
    const boxes = design.blocks.filter(b => b.g === "box");
    const exposed = (p, axis, dir) => boxes.some(o => o.p.every((x, i) => Math.abs(x - p[i] - (i === axis ? dir*BK : 0)) < 0.01)) ? "0" : "1";
    const capped = new Set(design.attaches.filter(a => a.kind === "roof" || a.kind === "stonePlain").flatMap(a => a.sups));
    const geoFor = (b) => {
      if (b.g === "box") return roundBox(BK, BK, BK, 0.12, [exposed(b.p, 0, 1), exposed(b.p, 0, -1), capped.has(b.key) ? "0" : exposed(b.p, 1, 1), "0", exposed(b.p, 2, 1), exposed(b.p, 2, -1)].join(""));
      if (b.g === "mer") return roundBox(0.3, 0.3, 0.3, 0.08, "111011");
      if (b.g === "wedge") return roundBox(0.44, BK, 0.8, 0.11, "100011");
      return GEO[b.g];
    };
    design.blocks.forEach(b => { const geo = geoFor(b); if (!groups.has(geo)) groups.set(geo, []); groups.get(geo).push(b); });
    for (const [geo, list] of groups){
      const im = inst(geo, tm.M.stone, list.length, root, true);
      list.forEach((b, i) => {
        m4.compose(new V3(...b.p), q4.setFromEuler(new THREE.Euler(0, b.ry || 0, 0)), ONE_S); im.setMatrixAt(i, m4);
        const crack0 = 0; // 沒被打到的牆面是完整的，中彈才裂
        im.setColorAt(i, new THREE.Color(1, 1, 1 - crack0));
        const pc = { type:"inst", im, idx:i, geo, p:new V3(...b.p), alive:true, supKeys: b.sups || (b.sup ? [b.sup] : []), need: b.sups ? b.sups.length : 1, tint:1, crack:crack0 };
        c.pieces.push(pc); if (b.key) byKey.set(b.key, pc);
      });
    }
    for (const a of design.attaches){
      const m = a.kind === "roof" ? tm.M.roof : a.kind === "flag" ? tm.M.flag : a.kind === "stonePlain" ? tm.M.stonePlain : M[a.kind];
      const o = mesh(a.geo, m, root, ...a.p); if (a.ry) o.rotation.y = a.ry;
      if (a.flag !== undefined) addFlag(o, tm, a.flag);
      if (a.kind === "ivy") o.castShadow = false;
      const pc = { type:"mesh", m:o, p:o.position.clone(), alive:true, supKeys:a.sups, need:a.need || 1 };
      c.pieces.push(pc); if (a.key) byKey.set(a.key, pc);
    }
    for (const pc of c.pieces) pc.supports = pc.supKeys.map(k => byKey.get(k)).filter(Boolean);
    const n = hp - 1, T = design.targets, picks = [];
    for (let i = 0; i < n; i++) picks.push(T[n <= 1 ? 0 : Math.round(i * (T.length - 1) / (n - 1))]);
    c.plan = [...picks, { final:true }];
    return c;
  }

  // ---------- 碎塊 ----------
  const debris = [];
  function groundAt(p){
    const side = p.x < 0 ? -1 : 1, t = teams[side < 0 ? 0 : 1];
    const lx = side < 0 ? p.x + ISL.cx : ISL.cx - p.x, lz = side < 0 ? p.z : -p.z;
    return heightAt(t.island.tiers, lx, lz);
  }
  function kill(c, pc, mode, fromW){
    if (!pc.alive) return; pc.alive = false;
    let o;
    if (pc.type === "inst"){
      const wm = new THREE.Matrix4(); pc.im.getMatrixAt(pc.idx, wm); wm.premultiply(pc.im.matrixWorld);
      o = mesh(pc.geo, pc.im.material, scene); wm.decompose(o.position, o.quaternion, o.scale);
      pc.im.setMatrixAt(pc.idx, ZERO); pc.im.instanceMatrix.needsUpdate = true;
    } else { o = pc.m; scene.attach(o); }
    const v = new V3((Math.random()-.5)*0.8, 0, (Math.random()-.5)*0.8);
    if (mode === "blast"){ const d = o.position.clone().sub(fromW).setY(0).normalize(); v.addScaledVector(d, 3 + Math.random()*3); v.y = 3.5 + Math.random()*4; }
    debris.push({ o, v, w:new V3((Math.random()-.5)*(mode === "blast" ? 9 : 2.5), (Math.random()-.5)*3, (Math.random()-.5)*(mode === "blast" ? 9 : 2.5)), half:0.5, cid:c.id, rest:false });
  }
  function propagate(c){
    for (let changed = true; changed;){
      changed = false;
      for (const pc of c.pieces){
        if (!pc.alive || !pc.supports.length) continue;
        if (pc.supports.filter(s => s.alive).length < pc.need){ kill(c, pc, "fall"); changed = true; }
      }
    }
  }

  // ---------- 粒子池：一般（閃光、碎屑煙）、煙（由深變淺、隨風飄）、火星 ----------
  // ponytail: 粒子池加到 1400 在 Chromium 會掉到 2 fps（原因未查），特效要多就先降發射量
  const PN = 600, pp = new Float32Array(PN*3), pv = new Float32Array(PN*3), pl = new Float32Array(PN), pm = new Float32Array(PN), ps = new Float32Array(PN), pk = new Uint8Array(PN);
  const puffIM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), M.puff, PN); puffIM.frustumCulled = false;
  for (let i = 0; i < PN; i++){ puffIM.setMatrixAt(i, ZERO); puffIM.setColorAt(i, new THREE.Color(1,1,1)); }
  scene.add(puffIM);
  let pIdx = 0; const tmpC = new THREE.Color(), SMOKE0 = new THREE.Color("#55515f"), SMOKE1 = new THREE.Color("#d6d2e0");
  const WIND = new V3(0.45, 0, 0.18);
  function puff(x, y, z, { size = 0.5, life = 0.8, vx = 0, vy = 1, vz = 0, color = "#ffffff", jitter = 0.6, kind = 0 } = {}){
    const i = pIdx = (pIdx + 1) % PN;
    pp[i*3] = x; pp[i*3+1] = y; pp[i*3+2] = z;
    pv[i*3] = vx + (Math.random()-.5)*jitter; pv[i*3+1] = vy + (Math.random()-.5)*jitter; pv[i*3+2] = vz + (Math.random()-.5)*jitter;
    pl[i] = pm[i] = life; ps[i] = size; pk[i] = kind; puffIM.setColorAt(i, tmpC.set(color));
  }
  function smoke(p, big = 1){ puff(p.x + (Math.random()-.5)*0.35, p.y, p.z + (Math.random()-.5)*0.35, { size:(0.22 + Math.random()*0.12)*big, life:2.6 + Math.random()*0.8, vy:1.1, jitter:0.25, kind:1 }); }
  const CN = 300, cp = new Float32Array(CN*3), cv = new Float32Array(CN*3), cl = new Float32Array(CN), cr = new Float32Array(CN*3);
  const chipIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.24, 0.27), TEAM.red.M.stonePlain, CN); chipIM.frustumCulled = false;
  for (let i = 0; i < CN; i++) chipIM.setMatrixAt(i, ZERO);
  scene.add(chipIM);
  let cIdx = 0;
  function chip(p, speed = 6){
    const i = cIdx = (cIdx + 1) % CN;
    cp.set([p.x, p.y, p.z], i*3); cv.set([(Math.random()-.5)*speed, 2 + Math.random()*speed*0.8, (Math.random()-.5)*speed], i*3); cl[i] = 1.6 + Math.random(); cr.set([Math.random()*6, Math.random()*6, Math.random()*6], i*3);
  }
  function explosion(p, big = 1){
    puff(p.x, p.y, p.z, { size:1.1*big, life:0.12, vy:0, jitter:0, color:"#fff4c8" });
    for (let i = 0; i < 9*big; i++){ const a = Math.random()*6.28; puff(p.x, p.y, p.z, { size:0.4 + Math.random()*0.35*big, life:0.3 + Math.random()*0.2, vx:Math.cos(a)*4, vy:1 + Math.random()*3, vz:Math.sin(a)*4, color: i % 3 ? "#ffb04a" : "#ffe08a" }); }
    for (let i = 0; i < 12*big; i++) puff(p.x + (Math.random()-.5)*1.2, p.y - 0.3 + (Math.random()-.5)*0.8, p.z + (Math.random()-.5)*1.2, { size:0.22 + Math.random()*0.22*big, life:0.9 + Math.random()*0.7, vy:0.6, jitter:2.4, color: i % 2 ? "#e3dfec" : "#cfc9da" });
    for (let i = 0; i < 14*big; i++) chip(p, 6 + big*2);
  }

  // ---------- 火：三團大小不一的火舌，各自閃動，冒火星與黑煙 ----------
  const flameGeo = new THREE.LatheGeometry([[0,0],[0.3,0.08],[0.4,0.3],[0.32,0.62],[0.16,0.98],[0.05,1.2],[0,1.28]].map(([x,y]) => new THREE.Vector2(x,y)), 14);
  function addFire(c, pW, scale = 1){
    const g = new THREE.Group(); scene.add(g);
    const parts = [[M.fireR, 0, 0, 1.0], [M.fireO, 0.24, 0.12, 0.72], [M.fireY, -0.16, -0.14, 0.55], [M.fireY, 0.04, 0.02, 0.42]].map(([m, x, z, s]) => {
      const o = new THREE.Mesh(flameGeo, m); o.position.set(x*scale, 0, z*scale); o.userData.s = s*scale; o.userData.ph = Math.random()*6; g.add(o); return o;
    });
    const f = { g, parts, acc:0, sAcc:0, anchor:null, scale };
    placeFire(c, f, pW);
    c.fires.push(f);
  }
  function placeFire(c, f, pW){
    const local = c.root.worldToLocal(pW.clone());
    let best = null;
    for (const pc of c.pieces){ if (!pc.alive || pc.type !== "inst") continue; const dh = Math.hypot(pc.p.x - local.x, pc.p.z - local.z); if (dh < 1.1 && pc.p.y < local.y + 0.4 && (!best || pc.p.y > best.p.y)) best = pc; }
    f.anchor = best;
    if (best) f.g.position.copy(c.root.localToWorld(best.p.clone().add(new V3(0, BK/2, 0))));
    else { const p = pW.clone(); p.y = (groundAt(p) ?? 0) + 0.02; f.g.position.copy(p); }
  }

  // ---------- 隊伍 ----------
  const teams = [-1, 1].map((side, i) => {
    const tm = side < 0 ? TEAM.red : TEAM.blue;
    const island = makeIsland(side, tm);
    return { i, side, tm, island, cannon: makeCannon(island.g, tm), castle:null, timer: 1.2 + i*1.5 };
  });
  teams.forEach(t => t.castle = makeCastle(t, cfg.hp));
  scene.updateMatrixWorld(true);
  for (const t of teams){
    const e = teams[1 - t.i].castle.root.getWorldPosition(new V3());
    const loc = t.island.g.worldToLocal(e.clone());
    t.cannon.g.rotation.y = -Math.atan2(loc.z - LAYOUT.cannon[1], loc.x - LAYOUT.cannon[0]);
  }
  function resetCastle(t){
    const c = t.castle;
    for (const r of runners.splice(0)) scene.remove(r.g);
    for (let i = debris.length - 1; i >= 0; i--) if (debris[i].cid === c.id){ scene.remove(debris[i].o); debris.splice(i, 1); }
    for (let i = shells.length - 1; i >= 0; i--) if (shells[i].ti !== t.i){ scene.remove(shells[i].m); shells.splice(i, 1); }
    c.fires.forEach(f => scene.remove(f.g));
    t.island.g.remove(c.root);
    t.castle = makeCastle(t, cfg.hp);
    scene.updateMatrixWorld(true);
  }

  // ---------- 鏡頭：平常只震；強化彈與最後一發才有運鏡 ----------
  // 單一畫面：一台相機同時框兩座島；rigs[0]、rigs[1] 指同一台，運鏡程式照舊
  const rig = { cam:new THREE.PerspectiveCamera(20, 1, 1, 900), baseAz:0, baseEl:0.6, baseDist:110, focus0:new V3(),
    cur:{ focus:new V3(), dist:110, az:0, el:0.6, roll:0 }, seq:[], shake:0, fit:[] };
  const rigs = [rig, rig];
  for (const x of [-25, 25]) for (const z of [-8, 8]) for (const y of [-1.5, 11]) rig.fit.push(new V3(x, y, z));
  function camPos(out, focus, dist, az, el){ return out.set(Math.cos(el)*Math.cos(az), Math.sin(el), Math.cos(el)*Math.sin(az)).multiplyScalar(dist).add(focus); }
  // 鏡頭：az、el 是度數，加在基準角度（正前方、俯角 40°）上；zoom 乘在自動距離上；fx/fy/fz 移動焦點（2026-12-07 使用者用拉桿調定）
  const view = { az:0, el:-5, zoom:0.88, fov:32, fx:0, fy:4, fz:-1 };
  const DEG = Math.PI / 180;
  // 畫面畫滿 w × h，鏡頭只照扣掉四邊 inset（頂列、設定卡、題目框）後的那塊框
  function fitRig(r, w, h, inset){
    const fitW = Math.max(1, w - inset.left - inset.right), fitH = Math.max(1, h - inset.top - inset.bottom);
    const aspect = fitW / fitH;
    r.baseAz = (90 + view.az) * DEG;
    r.baseEl = Math.min(89, Math.max(-30, 40 + view.el)) * DEG;
    r.focus0.set(view.fx, 1.8 + view.fy, view.fz);
    const cam = r.cam; cam.fov = view.fov; cam.aspect = aspect; cam.clearViewOffset(); cam.updateProjectionMatrix();
    let dist = 110;
    for (let k = 0; k < 4; k++){
      camPos(cam.position, r.focus0, dist, r.baseAz, r.baseEl); cam.lookAt(r.focus0); cam.updateMatrixWorld();
      let mx = 0; for (const p of r.fit){ const n = p.clone().project(cam); mx = Math.max(mx, Math.abs(n.x), Math.abs(n.y)); }
      dist *= mx / 0.98;
    }
    r.baseDist = dist * view.zoom;
    cam.setViewOffset(fitW, fitH, -inset.left, -inset.top, w, h);
    if (!r.inited){ r.cur.focus.copy(r.focus0); r.cur.dist = r.baseDist; r.cur.az = r.baseAz; r.cur.el = r.baseEl; r.inited = true; }
  }
  function basePose(r){ return { focus:r.focus0, dist:r.baseDist, az:r.baseAz, el:r.baseEl, roll:0, rate:3 }; }
  function pose(r, o){ return { focus: o.focus || r.focus0, dist: r.baseDist * (o.k ?? 1), az: r.baseAz + (o.az || 0), el: r.baseEl + (o.el || 0), roll: o.roll || 0, rate: o.rate || 6 }; }
  // 等兩隊按準備時的展示運鏡：繞整座戰場一圈（ORBIT 秒），像搖臂鏡頭——
  // 起步 RAMP 秒內慢慢加速，途中高度與距離緩緩起伏（壓低時拉近、抬高時拉遠），一圈接一圈不停。
  let showing = null;
  const ORBIT = 40, RAMP = 4;
  function showcasePose(t){
    // 角速度從 0 以平方曲線升到全速，積分起來角度才不會在起步時一頓
    const turns = (t < RAMP ? t*t*t / (3*RAMP*RAMP) : t - RAMP*2/3) / ORBIT;
    // 戰場是長條的：側面看（a≈0、π）壓低拉近；順著長邊看（a≈±π/2）近的那座島會擋住遠的，就拉遠拉高
    const a = turns * Math.PI * 2, along = Math.sin(a) ** 2;
    return pose(rig, { k:0.85 + along*0.3, az:a, el:-0.2 + along*0.22, rate:2.5 });
  }

  // 設定頁的巡禮：往同一個方向繞戰場，一路不停；兩座島看法不同——
  // 藍島：城堡正面、大砲、小屋；退到背面全景；紅島：池塘、貼近城門、升到屋頂、大砲側面，再直直拉遠。
  // 每個點是鏡頭的位置，中間用平滑曲線連起來。az 是繞到幾度（90 是正面）；at 是看島上哪裡（島自己的座標），沒有 at 就看全景
  const TOUR = [
    { az:90, el:0.46 },
    { az:158, el:0.2, team:1, at:[-4.4, 6.4, -0.5], dist:33 },
    { az:192, el:0.26, team:1, at:[6.6, 2.0, 3.0], dist:14 },
    { az:214, el:0.42, team:1, at:[7.8, 0.8, -3.0], dist:17 },
    { az:270, el:0.46 },
    { az:304, el:0.36, team:0, at:[6.4, 1.0, -4.0], dist:19 },
    { az:346, el:0.14, team:0, at:[-1.6, 3.6, -0.5], dist:20 },
    { az:396, el:0.44, team:0, at:[-4.4, 8.0, -0.5], dist:21 },
    { az:438, el:0.2, team:0, at:[7.0, 2.0, 3.2], dist:14 },
  ];
  // 每秒走「鏡頭距離的幾成」：照距離算，拉近時畫面才不會突然變快
  const TOUR_SPEED = 0.2;
  function tourPoint(i){
    const n = TOUR.length, p = TOUR[((i % n) + n) % n];
    return {
      focus: p.at ? teams[p.team].island.g.localToWorld(new V3(...p.at)) : rig.focus0,
      // 距離用對數內插，拉近拉遠才均勻；畫面窄的時候退遠一點，左右才不會切到
      zoom: Math.log(p.at ? p.dist * Math.max(1, 1.25 / rig.cam.aspect) : rig.baseDist * 1.19),
      az: (p.az + 360 * Math.floor(i / n)) * DEG, el: p.el,
    };
  }
  function tourAt(u){
    const i = Math.floor(u), k = u - i, [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(tourPoint);
    const mix = (w, x, y, z) => x + 0.5*k*(y - w + k*(2*w - 5*x + 4*y - z + k*(3*(x - y) + z - w)));
    const v = (key) => mix(a[key], b[key], c[key], d[key]);
    const f = (axis) => mix(a.focus[axis], b.focus[axis], c.focus[axis], d.focus[axis]);
    return { focus:new V3(f("x"), f("y"), f("z")), dist:Math.exp(v("zoom")), az:v("az"), el:v("el"), roll:0 };
  }
  function tourPose(){
    let u = 0, last = 0;
    const p = new V3(), q = new V3();
    return (t) => {
      const here = tourAt(u), ahead = tourAt(u + 0.01);
      const moved = camPos(p, here.focus, here.dist, here.az, here.el).distanceTo(camPos(q, ahead.focus, ahead.dist, ahead.az, ahead.el)) + here.focus.distanceTo(ahead.focus);
      u += (t - last) * TOUR_SPEED * 0.01 * here.dist / moved; last = t;
      return { ...here, rate:Math.min(14, 2 + t*2) };
    };
  }

  /** @param {"orbit" | "tour" | null} mode orbit：等兩隊準備時繞場；tour：設定頁的巡禮；null：回到遊戲視角 */
  function showcase(mode){
    // 減少動態效果：遊戲中不動；設定頁停在全景
    if (reducedMotion && mode === "orbit") mode = null;
    if (mode === showing) return;
    showing = mode;
    const run = mode === "orbit" ? showcasePose : mode === "tour" ? (reducedMotion ? () => ({ ...tourAt(0), rate:1e3 }) : tourPose()) : null;
    rig.seq = run ? [{ until:() => showing !== mode, pose:run }] : [];
    // 繞了好幾圈的角度換回離原本視角最近的那一圈，回去時才不會倒轉好幾圈
    const d = rig.cur.az - rig.baseAz; rig.cur.az = rig.baseAz + Math.atan2(Math.sin(d), Math.cos(d));
  }
  function updateRig(r, dt){
    let target = basePose(r);
    while (r.seq.length){
      const s = r.seq[0]; s.t = (s.t || 0) + dt;
      const done = s.until ? s.until() : s.t >= s.dur;
      if (done){ r.seq.shift(); continue; }
      target = s.pose(s.t); break;
    }
    const k = 1 - Math.exp(-dt * target.rate);
    r.cur.focus.lerp(target.focus, k); r.cur.dist += (target.dist - r.cur.dist)*k; r.cur.az += (target.az - r.cur.az)*k; r.cur.el += (target.el - r.cur.el)*k; r.cur.roll += (target.roll - r.cur.roll)*k;
    const cam = r.cam;
    camPos(cam.position, r.cur.focus, r.cur.dist, r.cur.az, r.cur.el);
    // 左右面用原本視角的右方向判斷、不跟著運鏡轉：鏡頭繞著走時同一面才不會亮暗互換
    sideRight.value.set(Math.sin(r.baseAz), 0, -Math.cos(r.baseAz));
    if (r.shake > 0.002){ const s = r.shake * r.cur.dist * 0.012; cam.position.x += (Math.random()-.5)*s; cam.position.y += (Math.random()-.5)*s; cam.position.z += (Math.random()-.5)*s; }
    r.shake *= Math.exp(-dt * 6);
    cam.lookAt(r.cur.focus); if (r.cur.roll) cam.rotateZ(r.cur.roll);
  }

  // ---------- 開砲與命中 ----------
  const shells = [];
  const ballGeo = new THREE.SphereGeometry(0.45, 16, 12), bigBallGeo = new THREE.SphereGeometry(0.62, 16, 12);
  let slow = 0;
  // onLand：這發真的打到城堡時呼叫，畫面上的耐久等這時才扣
  function fire(ti, dmg = 1, strong = false, power = null, onLand = null){
    const t = teams[ti], e = teams[1 - ti], c = e.castle;
    if (c.reserved >= c.plan.length){ onLand?.(); return; }
    const first = c.reserved;
    c.reserved = Math.min(c.plan.length, c.reserved + dmg);
    const final = c.reserved >= c.plan.length;
    if (reducedMotion){ impact({ ti, dmg, first, cine:false, final, m:null, power, onLand }); return; }
    if (power) return castPower(ti, dmg, first, final, power, onLand);
    const from = t.cannon.barrel.localToWorld(new V3(0, 1.35, 0));
    const step = c.plan[first];
    const to = step.final ? e.castle.root.localToWorld(new V3(-0.4, 3.2, 0)) : e.castle.root.localToWorld(new V3(...step.p));
    const m = mesh(strong ? bigBallGeo : ballGeo, M.ball, scene); m.position.copy(from);
    const cine = strong || final;
    const sh = { ti, dmg, first, final, from, to, t:0, dur: 1.25 + from.distanceTo(to)*0.015, m, pos:m.position, done:false, cine, onLand };
    shells.push(sh);
    t.cannon.kick = 1;
    puff(from.x, from.y, from.z, { size:1.1, life:0.14, vy:0, jitter:0, color:"#ffd27a" });
    for (let i = 0; i < 6; i++) puff(from.x, from.y, from.z, { size:0.45, life:0.9, vy:0.6, jitter:1.4, color:"#f4f1f8" });
    const r = rigs[ti];
    r.shake = Math.max(r.shake, 0.12);
    if (!cine) return;
    const cannonW = t.cannon.g.getWorldPosition(new V3()).setY(1);
    r.seq = [
      { dur:0.45, pose:() => pose(r, { focus:cannonW, k:0.36, az:0.45, el:-0.12, rate:9 }) },
      { until:() => sh.done, pose:() => pose(r, { focus: sh.pos.clone().lerp(sh.to, 0.35), k:0.62, az:0.22, el:-0.04, rate:3.2 }) },
    ];
  }
  function impact(sh){
    sh.onLand?.();
    const e = teams[1 - sh.ti], c = e.castle;
    let pW = sh.to ? sh.to.clone() : c.root.getWorldPosition(new V3()), final = false;
    for (let k = sh.first; k < Math.min(sh.first + sh.dmg, c.plan.length) && !c.done; k++){
      const s = c.plan[k]; c.step = k + 1;
      if (s.final){
        final = true; c.done = true;
        const center = c.root.localToWorld(new V3(0, 2, 0));
        for (const pc of c.pieces) kill(c, pc, pc.type === "inst" && Math.random() < 0.55 ? "blast" : "fall", center);
        explosion(center, 2.3); pW = center;
        for (let i = 0; i < 3; i++) addFire(c, center.clone().add(new V3((Math.random()-.5)*4, 0, (Math.random()-.5)*4)), 1.8);
        // 大招的最後一擊：崩塌繞鏡（約 3 秒）播完再停 3 秒才出結果
        if (onCollapsed) collapseTimer = setTimeout(() => onCollapsed(e.i), reducedMotion ? 0 : sh.power ? 6200 : 3400);
        continue;
      }
      const local = new V3(...s.p);
      pW = c.root.localToWorld(local.clone());
      const alive = c.pieces.filter(pc => pc.alive && pc.type === "inst").sort((a, b) => a.p.distanceTo(local) - b.p.distanceTo(local));
      let hits = alive.filter(pc => pc.p.distanceTo(local) < s.r); if (hits.length < 3) hits = alive.slice(0, 3);
      hits.forEach(pc => kill(c, pc, "blast", pW));
      for (const pc of alive){
        if (!pc.alive) continue; const d = pc.p.distanceTo(local);
        if (d < s.r*2.6){ const w = 1 - d/(s.r*2.6); pc.tint = Math.max(0.5, pc.tint * (1 - 0.32*w)); pc.crack = Math.min(0.85, pc.crack + 0.55*w); pc.im.setColorAt(pc.idx, tmpC.setRGB(pc.tint, pc.tint, 1 - pc.crack)); pc.im.instanceColor.needsUpdate = true; }
      }
      propagate(c);
      explosion(pW, sh.cine ? 2.1 : 1.4);
      if (c.emitters.length >= 3) c.emitters.shift();
      c.emitters.push({ p:pW.clone(), acc:0 });
      if (c.step >= Math.ceil(c.hp/2) && c.fires.length < 3) addFire(c, pW, 1.35);
    }
    // 錨點沒了的火落到地上
    for (const f of c.fires) if (f.anchor && !f.anchor.alive) placeFire(c, f, f.g.position.clone());
    if (sh.m) scene.remove(sh.m); sh.done = true;
    if (sh.power) powerBlast(sh.power, pW, c);
    spawnRunners(e, pW, final ? 10 : sh.power ? 6 : 3);
    if (reducedMotion) return;
    const ra = rigs[sh.ti], rd = rigs[1 - sh.ti], sg = Math.random() < 0.5 ? -1 : 1;
    if (sh.power){
      // 大招從頭到尾同一個鏡頭，命中後停一下再回總覽
      ra.seq = [{ dur:powerCam[sh.power].hold + (final ? 1.5 : 0), pose:sh.cam }, { dur:0.9, pose:() => basePose(ra) }];
      ra.shake = Math.max(ra.shake, final ? 1.0 : 0.6); slow = final ? 0.9 : 0.5;
    } else if (final){
      for (const r of [ra, rd]) r.seq = [{ dur:3.2, pose:(t) => pose(r, { focus:pW, k:0.42, az:0.25 + t*0.45, el:0.1, rate:2.2 }) }];
      ra.shake = rd.shake = 1.0; slow = 0.9;
    } else if (sh.cine){
      ra.seq = [
        { dur:2.2, pose:() => pose(ra, { focus:pW, k:0.3, az:0.55*sg, el:0.06, roll:0.05*sg, rate:7 }) },
        { dur:0.9, pose:() => basePose(ra) },
      ];
      if (rd !== ra) rd.seq = [{ dur:0.75, pose:() => pose(rd, { focus:pW, k:0.55, az:-0.2*sg, el:0.04, rate:9 }) }, { dur:0.7, pose:() => basePose(rd) }];
      ra.shake = Math.max(ra.shake, 0.45); rd.shake = Math.max(rd.shake, 1.1); slow = 0.5;
    } else {
      ra.shake = Math.max(ra.shake, 0.12); rd.shake = Math.max(rd.shake, 0.45);
    }
  }

  // ---------- 城堡被打時，隊色小人從城堡跑出來，跑到島邊就跳下去 ----------
  const runners = [];
  const RUN = { red: mat("#d8432a"), blue: mat("#2f5fc0"), skin: mat("#ffd9b0") };
  const runBody = new THREE.CapsuleGeometry(0.2, 0.34, 4, 8), runHead = new THREE.SphereGeometry(0.19, 12, 8);
  function spawnRunners(e, pW, n){
    const center = e.castle.root.getWorldPosition(new V3());
    for (let i = 0; i < n; i++){
      const g = new THREE.Group(), body = mesh(runBody, e.side < 0 ? RUN.red : RUN.blue, g), head = mesh(runHead, RUN.skin, g);
      body.position.y = 0.37; head.position.y = 0.86; g.scale.setScalar(2);
      const a = Math.random()*Math.PI*2, start = center.clone().add(new V3(Math.cos(a)*3.6, 0, Math.sin(a)*3.6));
      g.position.copy(start); g.position.y = groundAt(start) ?? 0;
      const away = start.clone().sub(center).setY(0).normalize().add(new V3((Math.random()-.5)*0.6, 0, (Math.random()-.5)*0.6)).normalize();
      scene.add(g);
      runners.push({ g, v:away.multiplyScalar(3.2 + Math.random()*1.8), vy:0, air:false, t:Math.random()*3, delay:i*0.12 + Math.random()*0.2 });
    }
  }
  function stepRunners(dt){
    for (let i = runners.length - 1; i >= 0; i--){
      const r = runners[i];
      if ((r.delay -= dt) > 0){ r.g.visible = false; continue; }
      r.g.visible = true; r.t += dt;
      const p = r.g.position;
      if (!r.air){
        p.x += r.v.x*dt; p.z += r.v.z*dt;
        r.g.rotation.y = Math.atan2(r.v.x, r.v.z);
        const gy = groundAt(p);
        // 跑到島外：往上一跳，然後掉下去
        if (gy === null){ r.air = true; r.vy = 6 + Math.random()*2; r.v.multiplyScalar(0.9); continue; }
        p.y = gy + Math.abs(Math.sin(r.t*16))*0.22;
        r.g.rotation.z = Math.sin(r.t*16)*0.12;
      } else {
        r.vy -= 18*dt; p.x += r.v.x*dt; p.y += r.vy*dt; p.z += r.v.z*dt;
        r.g.rotation.x += dt*7;
        if (p.y < -40){ scene.remove(r.g); runners.splice(i, 1); }
      }
    }
  }

  // ---------- 強化彈：火隕石、閃電（威力一樣，只差演出） ----------
  const fx = [];
  // 大招運鏡參數。up/side 是相機方向的上、側偏量；hold 是命中後停留秒數
  const powerCam = {
    meteor: { near:34, chase:0.5, follow:0.15, up0:4, up1:0.3, chaseSec:1, fall:3.2, height:90, side:0.35, rate:8, hold:2.2, ...meteor },
    lightning: { dist:40, fy:15, up:0.55, side:0.6, rate:4, hold:2.2 },
  };
  // 背景是淺色紙，加亮混色會被洗白看不見，一律用一般混色
  const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent:true, opacity, depthWrite:false });
  const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), waveGeo = new THREE.RingGeometry(0.82, 1, 48), coreGeo = new THREE.IcosahedronGeometry(1, 1);
  const UP = new V3(0, 1, 0);
  function flash(strength = 1){
    if (!reducedMotion) onFlash?.(strength);
  }
  function shockwave(p, color, size = 14, dur = 0.7){
    const m = new THREE.Mesh(waveGeo, glow(color, 0.95)); m.material.side = THREE.DoubleSide;
    m.rotation.x = -Math.PI/2; m.position.copy(p).setY(p.y + 0.2); scene.add(m);
    fx.push({ t:0, dur, tick:(k) => { const e = 1 - (1-k)**3; m.scale.setScalar(0.5 + e*size); m.material.opacity = 0.95*(1-k); }, end:() => { scene.remove(m); m.material.dispose(); } });
  }
  function beam(group, a, b, r, mat){
    const d = b.clone().sub(a), o = new THREE.Mesh(unitCyl, mat);
    o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(UP, d.clone().normalize()); o.scale.set(r, d.length(), r); group.add(o);
  }
  // 從天上往下的鋸齒閃電，另外分出兩條細枝
  function bolt(top, bottom){
    const g = new THREE.Group(), core = glow("#fffbd6"), halo = glow("#3aa8ff", 0.75);
    const pts = [top.clone()], n = 11;
    for (let i = 1; i < n; i++){ const k = i/n; pts.push(top.clone().lerp(bottom, k).add(new V3((Math.random()-.5)*3.2, 0, (Math.random()-.5)*3.2))); }
    pts.push(bottom.clone());
    for (let i = 0; i < pts.length - 1; i++){ beam(g, pts[i], pts[i+1], 0.22, core); beam(g, pts[i], pts[i+1], 0.7, halo); }
    for (const at of [3, 6]){
      let a = pts[at];
      for (let j = 0; j < 3; j++){ const b = a.clone().add(new V3((Math.random()-.5)*5, -3 - Math.random()*3, (Math.random()-.5)*5)); beam(g, a, b, 0.08, core); beam(g, a, b, 0.3, halo); a = b; }
    }
    scene.add(g);
    return { g, mats:[core, halo] };
  }
  function castPower(ti, dmg, first, final, power, onLand){
    const t = teams[ti], e = teams[1 - ti], c = e.castle, step = c.plan[first];
    const to = step.final ? c.root.localToWorld(new V3(-0.4, 3.2, 0)) : c.root.localToWorld(new V3(...step.p));
    const muzzle = t.cannon.barrel.localToWorld(new V3(0, 1.35, 0));
    t.cannon.kick = 1;
    const sh = { ti, dmg, first, final, to, pos:to.clone(), done:false, cine:true, power, m:null, onLand };
    const dir = Math.sign(to.x - muzzle.x) || 1;
    let cam;
    if (power === "meteor"){
      // 從很高的天上斜斜砸下來；鏡頭跟在隕石背後、比它再高一點往下看
      const sky = to.clone().add(new V3(-dir*16, powerCam.meteor.height, 12)), fall = powerCam.meteor.fall;
      const g = new THREE.Group(), core = new THREE.Mesh(coreGeo, glow("#ffe26b")), shell = new THREE.Mesh(coreGeo, glow("#ff7a1f", 0.75)), aura = new THREE.Mesh(coreGeo, glow("#e8341c", 0.45));
      core.scale.setScalar(1.6); shell.scale.setScalar(2.3); aura.scale.setScalar(3.3); g.add(core, shell, aura);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(2, 12, 16, 1, true), glow("#ff8a2a", 0.45)); tail.position.y = 6; g.add(tail);
      g.position.copy(sky); g.quaternion.setFromUnitVectors(UP, sky.clone().sub(to).normalize()); scene.add(g);
      sh.m = g; sh.pos = g.position;
      let tt = 0, acc = 0;
      sh.tick = (dt) => {
        tt += dt; if (tt < 0) return false;
        // 一開始就有速度，越落越快
        const k = Math.min(1, tt / fall), e = 0.35*k + 0.65*k*k*k; sh.tt = tt;
        g.position.lerpVectors(sky, to, e); shell.rotation.y += dt*9; aura.rotation.x += dt*6;
        const s = 1 + Math.sin(tt*40)*0.08; shell.scale.setScalar(2.3*s); aura.scale.setScalar(3.3*(2 - s));
        acc += dt;
        while (acc > 0.022){
          acc -= 0.022; const p = g.position;
          puff(p.x, p.y, p.z, { size:1.2 + Math.random()*0.7, life:0.6, vy:0.5, jitter:1.2, color: Math.random() < 0.5 ? "#4a4650" : "#a9a5ae" });
          puff(p.x, p.y, p.z, { size:0.16, life:1, vy:1.5, jitter:5, color:"#ff9a2a", kind:2 });
        }
        if (Math.random() < 0.5) rig.shake = Math.max(rig.shake, 0.08 + k*0.25);
        return k >= 1;
      };
      // 相機在隕石後上方、往旁邊偏一點，避開火尾巴
      const castleMid = c.root.getWorldPosition(new V3()).add(new V3(0, 3, 0));
      // 下落途中貼近隕石；快落地時最近停在 near，城堡還是整座入鏡。前 chaseSec 秒維持 up0 追尾，之後才從俯視壓到 up1（平視）
      cam = () => { const P = powerCam.meteor, u = Math.min(1, Math.max(0, ((sh.tt ?? 0) - P.chaseSec) / Math.max(0.1, fall - P.chaseSec))), up = P.up0 + (P.up1 - P.up0)*u, back = sky.clone().sub(to).setY(0).normalize().add(new V3(0, up, P.side));
        const focus = sh.pos.clone().lerp(castleMid, P.follow); return rawPose(focus, Math.max(P.near, sh.pos.distanceTo(focus)*P.chase + 8), back, P.rate); };
    } else {
      // 城堡正前方上空展開魔法陣，蓄力後雷電從陣中心劈下
      // 三層魔法陣疊在城堡上空：最上層最大、往下越來越小，從最上層依序展開
      const top = to.clone().add(new V3(0, 18, 0));
      const tex = magicTex(), tilt = new THREE.Group(); scene.add(tilt);
      const layers = [{ y:18, size:24 }, { y:14.5, size:17 }, { y:11.5, size:11 }].map(({ y, size }, i) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map:tex, transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false }));
        // 魔法陣保持水平，鏡頭從斜上方看；相鄰兩層反向轉
        m.position.copy(to).y += y; m.rotation.x = -Math.PI/2; m.scale.setScalar(0.01); m.userData = { at:0.6 + i*0.45, spin: i % 2 ? -1 : 1 }; tilt.add(m);
        return m;
      });
      const pillar = new THREE.Mesh(unitCyl, glow("#3aa8ff", 0));
      pillar.position.copy(top.clone().lerp(to, 0.5)); pillar.scale.set(2.2, top.y - to.y, 2.2); scene.add(pillar);
      let tt = 0, cur = null;
      const clear = () => { if (cur){ scene.remove(cur.g); cur.mats.forEach(m => m.dispose()); cur = null; } };
      const strike = (big) => { clear(); cur = bolt(top, to); flash(big ? 1.3 : 0.5); };
      sh.tick = (dt) => {
        tt += dt;
        for (const m of layers){ const open = Math.min(1, Math.max(0, (tt - m.userData.at) / 0.7));
          m.scale.setScalar(0.01 + (1 - (1 - open)**3)); m.material.opacity = open; m.rotation.z += dt*(1.2 + tt*2)*m.userData.spin; }
        pillar.material.opacity = Math.min(0.6, Math.max(0, tt - 1.6) * 0.5);
        if (tt > 0.6 && Math.random() < 0.7){ const a = Math.random()*6.28; puff(top.x + Math.cos(a)*9.5, top.y, top.z + Math.sin(a)*9.5, { size:0.14, life:0.6, vy:-6, jitter:0.6, color: Math.random() < 0.5 ? "#3aa8ff" : "#ffe94d", kind:2 }); }
        if (tt < 3.0) return false;
        strike(true); scene.remove(pillar); pillar.material.dispose();
        // 再補劈兩下，然後魔法陣收掉
        fx.push({ t:0, dur:0.9, hits:0, tick(k, d){
          if (this.hits < 2 && k > 0.12 + this.hits*0.15){ this.hits++; strike(false); }
          if (k > 0.6) clear();
          for (const m of layers){ m.rotation.z += d*5*m.userData.spin; m.material.opacity = k < 0.3 ? 1 : Math.max(0, 1 - (k - 0.3)/0.4); } },
          end:() => { clear(); scene.remove(tilt); tex.dispose(); layers.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); } });
        return true;
      };
      // 站在城堡正前方（朝攻方那面）稍微仰著看，魔法陣在城堡正上方入鏡
      cam = () => { const P = powerCam.lightning; return rawPose(c.root.getWorldPosition(new V3()).add(new V3(0, P.fy, 0)), P.dist, new V3(-dir, P.up, P.side), P.rate); };
    }
    sh.cam = cam;
    shells.push(sh);
    const r = rig;
    r.shake = Math.max(r.shake, 0.2);
    r.seq = [{ until:() => sh.done, pose:cam }];
    // 火隕石直接切到隕石背後，一放就看得到它
    if (power === "meteor"){ const p = cam(); r.cur.focus.copy(p.focus); r.cur.dist = p.dist; r.cur.az = p.az; r.cur.el = p.el; r.cur.roll = 0; }
  }
  // 直接指定鏡頭方向（從焦點指向相機）；角度換算到基準角附近，回總覽時不會繞一大圈
  function rawPose(focus, dist, dirVec, rate){
    const d = dirVec.clone().normalize();
    let az = Math.atan2(d.z, d.x);
    while (az - rig.baseAz > Math.PI) az -= Math.PI*2;
    while (az - rig.baseAz < -Math.PI) az += Math.PI*2;
    return { focus, dist, az, el:Math.asin(d.y), roll:0, rate };
  }
  // 魔法陣貼圖：雙圓環、六芒星、刻度符文，藍框黃芯
  let magicCanvas = null;
  function magicTex(){
    if (!magicCanvas){
      const S = 512, cv = document.createElement("canvas"); cv.width = cv.height = S;
      const g = cv.getContext("2d"), c = S/2; g.translate(c, c); g.lineCap = "round";
      const ring = (r, w, col) => { g.beginPath(); g.arc(0, 0, r, 0, Math.PI*2); g.lineWidth = w; g.strokeStyle = col; g.stroke(); };
      g.shadowColor = "#3aa8ff"; g.shadowBlur = 18;
      ring(240, 10, "#2a8cff"); ring(222, 4, "#2a8cff"); ring(150, 6, "#2a8cff"); ring(70, 5, "#ffd23a");
      for (let i = 0; i < 48; i++){ const a = i/48*Math.PI*2, r0 = i % 4 ? 226 : 200; g.beginPath(); g.moveTo(Math.cos(a)*r0, Math.sin(a)*r0); g.lineTo(Math.cos(a)*236, Math.sin(a)*236); g.lineWidth = i % 4 ? 3 : 6; g.strokeStyle = "#2a8cff"; g.stroke(); }
      for (const off of [0, Math.PI/3]){ g.beginPath(); for (let i = 0; i <= 3; i++){ const a = off + i/3*Math.PI*2 - Math.PI/2; g[i ? "lineTo" : "moveTo"](Math.cos(a)*215, Math.sin(a)*215); } g.lineWidth = 7; g.strokeStyle = "#ffd23a"; g.stroke(); }
      for (let i = 0; i < 6; i++){ const a = i/6*Math.PI*2; g.beginPath(); g.arc(Math.cos(a)*185, Math.sin(a)*185, 16, 0, Math.PI*2); g.lineWidth = 4; g.strokeStyle = "#2a8cff"; g.stroke(); }
      magicCanvas = cv;
    }
    const tex = new THREE.CanvasTexture(magicCanvas); tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }
  function powerBlast(power, p, c){
    const meteor = power === "meteor";
    flash(meteor ? 1.1 : 0.9);
    shockwave(p, meteor ? "#ff8a2a" : "#3aa8ff", meteor ? 13 : 9, 0.8);
    shockwave(p, meteor ? "#ffd84d" : "#ffe94d", meteor ? 7 : 5, 0.45);
    explosion(p, 3);
    if (meteor){
      const ball = new THREE.Mesh(coreGeo, glow("#ff7a1f", 0.9)), inner = new THREE.Mesh(coreGeo, glow("#ffe26b"));
      ball.position.copy(p); inner.position.copy(p); scene.add(ball, inner);
      fx.push({ t:0, dur:0.75, tick:(k) => { const e = 1 - (1-k)**2; ball.scale.setScalar(1 + e*7); inner.scale.setScalar(0.6 + e*4.5*(1-k)); ball.material.opacity = 0.9*(1-k)**1.5; inner.material.opacity = 1 - k; }, end:() => { scene.remove(ball, inner); ball.material.dispose(); inner.material.dispose(); } });
      // 火柱往上衝，再散成黑煙
      for (let i = 0; i < 70; i++){ const a = Math.random()*6.28, r = Math.random()*1.6; puff(p.x + Math.cos(a)*r, p.y, p.z + Math.sin(a)*r, { size:0.9 + Math.random()*0.9, life:0.6 + Math.random()*0.5, vx:Math.cos(a)*2, vy:7 + Math.random()*9, vz:Math.sin(a)*2, jitter:1, color: i % 3 ? "#ff6a1f" : "#ffd45a" }); }
      for (let i = 0; i < 40; i++) puff(p.x, p.y + 1, p.z, { size:0.14, life:1.6, vy:5, jitter:12, color:"#ffcf4a", kind:2 });
      for (let i = 0; i < 8; i++) smoke(p.clone().add(new V3((Math.random()-.5)*4, Math.random()*3, (Math.random()-.5)*4)), 2.2);
      if (c.fires.length < 4) addFire(c, p, 1.6);
    } else {
      // 電光往四周炸開
      for (let i = 0; i < 60; i++){ const a = Math.random()*6.28; puff(p.x, p.y + 0.5, p.z, { size:0.16, life:0.7 + Math.random()*0.5, vx:Math.cos(a)*(8 + Math.random()*8), vy:2 + Math.random()*8, vz:Math.sin(a)*(8 + Math.random()*8), jitter:2, color: i % 2 ? "#3aa8ff" : "#ffe94d", kind:2 }); }
      for (let i = 0; i < 24; i++){ const a = Math.random()*6.28; puff(p.x, p.y, p.z, { size:0.7 + Math.random()*0.6, life:0.35, vx:Math.cos(a)*6, vy:2, vz:Math.sin(a)*6, color: i % 2 ? "#3aa8ff" : "#9fe0ff" }); }
      for (let i = 0; i < 6; i++) smoke(p.clone().add(new V3((Math.random()-.5)*3, Math.random()*2, (Math.random()-.5)*3)), 2);
    }
  }

  // ---------- 每格更新 ----------
  const tmpV = new V3(), tmpS = new V3();
  let collapseTimer = 0;
  function step(time, dtReal){
    const dt = dtReal * (slow > 0 ? 0.32 : 1); slow = Math.max(0, slow - dtReal);
    for (let i = shells.length - 1; i >= 0; i--){
      const s = shells[i];
      if (s.tick){ if (s.tick(dt)){ impact(s); shells.splice(i, 1); } continue; }
      s.t += dt / s.dur; const k = Math.min(1, s.t);
      s.m.position.lerpVectors(s.from, s.to, k); s.m.position.y += Math.sin(k*Math.PI) * (3 + s.from.distanceTo(s.to)*0.12);
      s.trail = (s.trail || 0) + dt; if (s.trail > 0.03){ s.trail = 0; puff(s.pos.x, s.pos.y, s.pos.z, { size: s.dmg > 1 ? 0.2 : 0.14, life:0.45, vy:0, jitter:0.08, color: s.dmg > 1 ? "#ffc4ad" : "#ebe7f4" }); }
      if (k >= 1){ impact(s); shells.splice(i, 1); }
    }
    for (let i = fx.length - 1; i >= 0; i--){ const f = fx[i]; f.t += dt; const k = Math.min(1, f.t / f.dur); f.tick(k, dt); if (k >= 1){ f.end?.(); fx.splice(i, 1); } }
    for (const t of teams){ t.cannon.kick = Math.max(0, t.cannon.kick - dt*3); t.cannon.barrel.position.x = -t.cannon.kick*0.35; }
    for (const d of debris){
      if (d.rest) continue;
      d.v.y -= 18*dt; d.o.position.addScaledVector(d.v, dt);
      d.o.rotation.x += d.w.x*dt; d.o.rotation.y += d.w.y*dt; d.o.rotation.z += d.w.z*dt;
      const gy = groundAt(d.o.position);
      if (gy !== null && d.o.position.y < gy + d.half && d.o.position.y > gy - 1 && d.v.y < 0){
        d.o.position.y = gy + d.half; d.v.y *= -0.25; d.v.x *= 0.55; d.v.z *= 0.55; d.w.multiplyScalar(0.45);
        if (d.v.length() < 0.6) d.rest = true;
      }
      if (d.o.position.y < -40){ d.rest = true; d.o.visible = false; }
    }
    for (const t of teams){
      const c = t.castle;
      for (const em of c.emitters){ em.acc += dt; if (em.acc > 0.16){ em.acc = 0; smoke(em.p, 1.5); } }
      for (const f of c.fires){
        f.acc += dt; f.sAcc += dt;
        f.parts.forEach(o => { const s = o.userData.s, ph = o.userData.ph; const fl = 1 + Math.sin(time*17 + ph)*0.14 + Math.sin(time*29 + ph*2)*0.08; o.scale.set(s*(2 - fl)*0.9, s*fl, s*(2 - fl)*0.9); o.rotation.z = Math.sin(time*7 + ph)*0.12; o.rotation.x = Math.cos(time*6 + ph)*0.1; });
        if (f.acc > 0.07){ f.acc = 0; const p = f.g.position; puff(p.x + (Math.random()-.5)*0.4*f.scale, p.y + 0.8*f.scale, p.z + (Math.random()-.5)*0.4*f.scale, { size:0.06, life:0.9, vy:2.4, jitter:0.7, color: Math.random() < 0.5 ? "#ffd45a" : "#ff9a3a", kind:2 }); }
        if (f.sAcc > 0.2){ f.sAcc = 0; smoke(tmpS.copy(f.g.position).add(new V3(0, 1.3*f.scale, 0)), 1.6); }
      }
    }
    for (let i = 0; i < PN; i++){
      if (pl[i] <= 0) continue;
      pl[i] -= dt;
      if (pl[i] <= 0){ puffIM.setMatrixAt(i, ZERO); continue; }
      const k = 1 - pl[i]/pm[i];
      let s;
      if (pk[i] === 1){
        pv[i*3+1] *= 0.99; pp[i*3] += (pv[i*3] + WIND.x*k*2)*dt; pp[i*3+1] += pv[i*3+1]*dt; pp[i*3+2] += (pv[i*3+2] + WIND.z*k*2)*dt;
        s = ps[i] * (0.6 + 2.6*k) * (k > 0.75 ? (1 - k)/0.25 : 1);
        puffIM.setColorAt(i, tmpC.copy(SMOKE0).lerp(SMOKE1, Math.min(1, k*1.6)));
      } else if (pk[i] === 2){
        for (let a = 0; a < 3; a++) pp[i*3+a] += pv[i*3+a]*dt; pv[i*3] += Math.sin(i + pl[i]*9)*dt*2;
        s = ps[i] * (1 - k);
      } else {
        pv[i*3+1] *= 0.985; for (let a = 0; a < 3; a++){ pv[i*3+a] *= 0.97; pp[i*3+a] += pv[i*3+a]*dt; }
        s = ps[i] * (0.65 + 0.9*k) * (k > 0.7 ? (1 - k)/0.3 : 1);
      }
      m4.compose(tmpV.set(pp[i*3], pp[i*3+1], pp[i*3+2]), ONE_Q, tmpS.set(s, s, s)); puffIM.setMatrixAt(i, m4);
    }
    puffIM.instanceMatrix.needsUpdate = true; puffIM.instanceColor.needsUpdate = true;
    for (let i = 0; i < CN; i++){
      if (cl[i] <= 0) continue;
      cl[i] -= dt;
      if (cl[i] <= 0){ chipIM.setMatrixAt(i, ZERO); continue; }
      cv[i*3+1] -= 18*dt; for (let a = 0; a < 3; a++) cp[i*3+a] += cv[i*3+a]*dt;
      tmpV.set(cp[i*3], cp[i*3+1], cp[i*3+2]);
      const gy = groundAt(tmpV);
      if (gy !== null && tmpV.y < gy + 0.08 && tmpV.y > gy - 0.6){ cp[i*3+1] = gy + 0.08; cv[i*3+1] *= -0.3; cv[i*3] *= 0.5; cv[i*3+2] *= 0.5; }
      const s = Math.min(1, cl[i]/0.3);
      m4.compose(tmpV, q4.setFromEuler(new THREE.Euler(cr[i*3]*cl[i], cr[i*3+1]*cl[i], cr[i*3+2]*cl[i])), tmpS.set(s, s, s)); chipIM.setMatrixAt(i, m4);
    }
    chipIM.instanceMatrix.needsUpdate = true;
    flags.forEach((f, i) => f.rotation.y = Math.sin(time*3 + i) * 0.35);
    stepRunners(dt);
  }


  return {
    step, fire, teams, rig, fitRig, updateRig, showcase, resetCastle,
    /** 這一隊的城堡已經垮了，或還有砲彈在飛 */
    busy: (side) => teams[side].castle.done || shells.length > 0,
    reset(next){
      clearTimeout(collapseTimer);
      cfg.hp = next;
      slow = 0;
      showcase(null);
      rig.seq = []; rig.shake = 0;
      teams.forEach(resetCastle);
    },
    /** 左右面的分界方向（世界座標） */
    sideRight: sideRight.value,
    // 做同一套三色平塗模型用的零件
    mat, mesh, inst, slab, mergeGeos, puff,
    dispose(){ clearTimeout(collapseTimer); },
  };
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ durability: number, reducedMotion: boolean, onCollapsed?: (side: number) => void }} options
 */
export function createCannonEngine(canvas, { durability, reducedMotion, onCollapsed }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();

  // 方向光只拿來投影子；明暗由下面的三色平塗決定
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.position.set(-22, 40, 16); sun.target.position.set(0, 0, 0); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left:-36, right:36, top:26, bottom:-26, near:1, far:110 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;

  const field = createBattlefield(scene, { durability, reducedMotion, onCollapsed, soil:{
    // 設定頁的運鏡壓得低、看得到島的側面；深色自動調暗會變成全黑，暗面直接給色
    red:{ soilRight:"#6e2c23", bandRight:"#8f3b2d", deepRight:"#4a1c17" }, blue:{ soilRight:"#20325a", bandRight:"#2f4880", deepRight:"#17233f" },
  }, onFlash(strength){
    canvas.animate?.([{ filter:`brightness(${1 + 1.4*strength}) saturate(${1 + 0.5*strength})` }, { filter:"none" }], { duration:420, easing:"ease-out" });
  } });
  const { rig } = field;

  // ---------- 版面與繪製 ----------
  let width = 0, height = 0, inset = null, goal = null;
  const EDGES = ["top", "right", "bottom", "left"];
  function resize(w, h, next){
    goal = next;
    const resized = w !== width || h !== height;
    width = w; height = h;
    // 藏起來時（手機的設定頁）沒有大小，量了會算出 NaN
    if (w < 2 || h < 2) return;
    if (!inset || reducedMotion) inset = { ...next };
    field.fitRig(rig, w, h, inset);
    if (!resized) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    // 改大小會清空畫布，當場補畫才不會閃一格
    field.updateRig(rig, 0);
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, rig.cam);
  }
  /** 設定卡收走、題目框升上來時，鏡頭慢慢移到新的位置 */
  function easeInset(dt){
    if (!inset || EDGES.every(e => inset[e] === goal[e])) return;
    const k = 1 - Math.exp(-dt * 4);
    for (const e of EDGES) inset[e] = Math.abs(goal[e] - inset[e]) < 0.5 ? goal[e] : inset[e] + (goal[e] - inset[e])*k;
    field.fitRig(rig, width, height, inset);
  }
  function frame(t, dt){
    if (width >= 2 && height >= 2) easeInset(dt);
    field.step(t, dt); field.updateRig(rig, dt);
    renderer.shadowMap.needsUpdate = true;
    if (width >= 2 && height >= 2) renderer.render(scene, rig.cam);
  }
  let last = performance.now(), running = true, raf = 0;
  function loop(now){
    if (!running) return;
    // 第一幀的 rAF 時間可能比 last 還早，時間差不能是負的
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    frame(now / 1000, dt);
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  return {
    resize,
    /** side 0 是紅隊、1 是藍隊 */
    fire: (side, damage, strong, power, onLand) => field.fire(side, damage, strong, power, onLand),
    /** 展示運鏡：orbit、tour，或 null 回到遊戲視角 */
    showcase: field.showcase,
    reset: field.reset,
    dispose(){
      running = false; cancelAnimationFrame(raf); field.dispose();
      scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
      renderer.dispose();
    },
  };
}
