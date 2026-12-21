// 三色平塗的材質與幾何零件：城堡戰、首頁浮島、抽籤島共用。
import * as THREE from "three";

/** 同一組材質共用一個 sideRight（左右面的分界方向），所以一個場景建一組。shade 是影子乘上去的顏色 */
export function createToon({ shade = [0.64, 0.66, 0.82] } = {}) {
  // ---------- 材質：頂面／左面／右面三色（依這台相機看過去判斷）＋ 磚紋、裂痕、牆腳暗部、投影 ----------
  const VS = `
    #include <common>
    #include <shadowmap_pars_vertex>
    varying vec3 vNw; varying vec3 vNv; varying vec3 vW; varying vec3 vTint; varying vec3 vP; varying vec3 vRay;
    void main(){
      mat4 m = modelMatrix;
      #ifdef USE_INSTANCING
        m = modelMatrix * instanceMatrix;
      #endif
      vec4 worldPosition = m * vec4(position, 1.0);
      vW = worldPosition.xyz;
      vP = position;
      vRay = position - (inverse(m) * vec4(cameraPosition, 1.0)).xyz;
      vNw = normalize(mat3(m) * normal);
      vec3 transformedNormal = normalize(mat3(viewMatrix) * vNw);
      vNv = transformedNormal;
      vTint = vec3(1.0);
      #ifdef USE_INSTANCING_COLOR
        vTint = instanceColor;
      #endif
      #ifdef USE_COLOR
        vTint *= color;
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
    uniform vec3 uTop, uLeft, uRight, uSideRight, uShadow; uniform float uBrick, uAO, uAOBase, uCrack, uShade, uTint;
    varying vec3 vNw; varying vec3 vNv; varying vec3 vW; varying vec3 vTint; varying vec3 vP; varying vec3 vRay;
    uniform vec3 uPane, uHole; uniform float uDepth;
    #ifdef CHECKER_TOP
      uniform vec3 uCheckerColor;
      uniform float uCheckerSize;
    #endif
    // 圓角矩形：>0 在洞外
    float paneSd(vec2 q){ vec2 d = abs(q) - uPane.xy + uPane.z; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - uPane.z; }
    float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    void main(){
      vec3 n = normalize(vNw);
      // 左右面照原本視角的右方向分（固定在世界座標），正對鏡頭的面歸右面；照畫面座標或跟著運鏡轉，一動鏡頭顏色就會亂跳
      vec3 col = n.y > 0.55 ? uTop : (dot(n, uSideRight) < -0.05 ? uLeft : uRight);
      #ifdef CHECKER_TOP
        // 同一張格網覆蓋不同高度的草面，垂直岸壁維持原色。
        vec2 cell = floor(vW.xz / uCheckerSize);
        if (n.y > 0.55 && mod(cell.x + cell.y, 2.0) > 0.5) col = uCheckerColor;
      #endif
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
      if (uPane.x > 0.0) {
        // 門窗：沿視線往牆裡走 uDepth，走得到底看到洞裡的暗色，撞到邊就是窗台（亮）、側壁或上緣（暗）
        if (paneSd(vP.zy) > 0.0) discard;
        vec3 rd = normalize(vRay);
        vec2 q = vP.zy + rd.zy * (uDepth / max(-rd.x, 0.25));
        col = uHole;
        if (paneSd(q) > 0.0) {
          vec2 out2 = normalize(max(abs(q) - uPane.xy + uPane.z, 0.0) * sign(q));
          col = out2.y < -0.6 ? uLeft : uRight * (out2.y > 0.6 ? 0.55 : 0.72);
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
      if (uShade > 0.5) { float sh = getShadowMask(); col = mix(col * uShadow, col, sh); }
      gl_FragColor = vec4(uTint > 0.5 ? col * vTint : col * vTint.r, 1.0);
      #include <colorspace_fragment>
    }`;
  // 所有材質共用：鏡頭的水平右方向，每幀由 updateRig 更新
  const sideRight = { value:new THREE.Vector3(1, 0, 0) }, shadow = { value:new THREE.Vector3(...shade) };
  function mat(hex, o = {}){
    const base = new THREE.Color(hex);
    const top = o.top ? new THREE.Color(o.top) : base.clone().offsetHSL(0, -0.03, 0.09);
    const right = o.right ? new THREE.Color(o.right) : base.clone().offsetHSL(0, 0.02, -0.11);
    const m = new THREE.ShaderMaterial({
      lights:true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, {
        uTop:{value:top}, uLeft:{value:base}, uRight:{value:right}, uBrick:{value:o.brick ? 1 : 0},
        uAO:{value:o.ao ? 1 : 0}, uAOBase:{value:o.ao || 0}, uCrack:{value:o.crack || 0}, uShade:{value:o.noShade ? 0 : 1}, uTint:{value:o.tint ? 1 : 0},
        uPane:{value:new THREE.Vector3(...(o.pane || [0, 0, 0]))}, uHole:{value:new THREE.Color("#4a3028")}, uDepth:{value:o.depth || 0},
      }]),
      vertexShader:VS, fragmentShader:FS, vertexColors:!!o.vertex,
    });
    if (o.checker) {
      m.defines.CHECKER_TOP = 1;
      m.uniforms.uCheckerColor = { value: new THREE.Color(o.checker.color) };
      m.uniforms.uCheckerSize = { value: o.checker.size };
    }
    m.uniforms.uSideRight = sideRight; m.uniforms.uShadow = shadow;
    return m;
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
  function mergeGeos(list){
    const pos = [], nor = [];
    for (const g0 of list){ const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); return g;
  }
  return { mat, mesh, inst, slab, mergeGeos, sideRight };
}
