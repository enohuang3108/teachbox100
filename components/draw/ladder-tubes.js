// 爬格子的彈珠台：彈珠先在最左邊的管子排隊，拉彈簧把彈珠打上去，沿最上面的橫管走到自己的名字，再從透明的彎管滾到底。
// 演到哪裡（排隊、彈簧、發射、滾動、木牌、鏡頭）在 lib/ladder/table.ts、形狀在 lib/ladder/shapes.ts，兩版共用；這裡只把它畫出來。
import * as THREE from "three";
import { MAX_PLAYERS as MAX } from "@/lib/ladder/game";
import { trailShape, tubeShape } from "@/lib/ladder/shapes";
import { BANDS, BODIES, createTable, FACE, PANEL, ROPE_Y, SIGN_Y, SPRING, STROKE } from "@/lib/ladder/table";
import { TUBE } from "@/lib/ladder/tubes";
import { textPlane } from "./models";

const RED = "#e2583a", YELLOW = "#f2b632", CREAM = "#fff3dc", NAVY = "#3b4560", WOOD = "#c98d52", PLANK = "#e9bd7f", INK = "#4a2c1a";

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

/** 算好的形狀包成 three.js 的 */
const geometry = ({ pos, nor, idx }) => { const g = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3)); if (nor) g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); return g.setIndex(new THREE.BufferAttribute(idx, 1)); };

/** 彈簧拉桿：籠子裡一條彈簧，往下拉底下的球頭就壓緊 */
function plunger(K, parent) {
  const { cyl, mesh, m } = K, root = new THREE.Group(), rod = new THREE.Group(); parent.add(root); root.add(rod);
  cyl(0.62, 0.62, 0.34, RED, root, 0, 1.05, 0, 32); cyl(0.62, 0.62, 0.34, RED, root, 0, 2.75, 0, 32); cyl(0.36, 0.6, 0.26, YELLOW, root, 0, 3.05, 0, 32);
  for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + ((i + 0.5) / 5) * Math.PI * 2; cyl(0.055, 0.055, 1.5, CREAM, root, Math.cos(a) * 0.53, 1.9, Math.sin(a) * 0.53, 10); }
  cyl(0.1, 0.1, 2.1, CREAM, rod, 0, 1.5, 0, 14); cyl(0.42, 0.42, 0.16, CREAM, rod, 0, 2.5, 0, 28); cyl(0.2, 0.2, 0.12, NAVY, rod, 0, 0.72, 0, 20); mesh(new THREE.SphereGeometry(0.4, 28, 20), m(YELLOW), rod, 0, 0.36, 0);
  const turns = 6, high = SPRING, points = Array.from({ length: turns * 16 + 1 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 0.32, (i / (turns * 16)) * high, Math.sin(a) * 0.32); });
  const spring = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), turns * 20, 0.06, 8), m(YELLOW), root, 0, 1.22, 0);
  return { root, rod, spring, pull: (k) => { rod.position.y = -STROKE * k; spring.scale.y = 1 - (STROKE * k) / high; } };
}

export function ladderTubes(K, g, ready) {
  const { m, mesh, C } = K, root = new THREE.Group(), table = createTable(); g.add(root);
  const frame = mesh(new THREE.BufferGeometry(), m(RED), root), board = mesh(new THREE.BufferGeometry(), m(PANEL, { top: PANEL, right: PANEL }), root), stand = mesh(new THREE.BufferGeometry(), m(NAVY), root), lever = plunger(K, root);
  // 先只寫深度再上色：只留最前面那層玻璃，兩條管子交會的地方才是通的，看不到裡面的管壁
  const veil = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })), tubes = new THREE.Mesh(veil.geometry, glass());
  for (const [o, order] of [[veil, 1], [tubes, 2]]) { o.renderOrder = order; o.frustumCulled = false; o.position.z = FACE; root.add(o); }
  const collars = C.inst(new THREE.CylinderGeometry(1.2, 1.2, 0.7, 28, 1), m(YELLOW), MAX, root); collars.frustumCulled = false;
  const balls = C.inst(new THREE.SphereGeometry(1, 28, 20), C.mat("#ffffff", { top: "#ffffff", right: "#dcd8e4", tint: 1 }), MAX, root, true), bands = C.inst(new THREE.SphereGeometry(1.015, 28, 4, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.16), C.mat("#ffffff", { top: "#ffffff", right: "#dcd8e4", tint: 1 }), MAX, root, true);
  balls.frustumCulled = bands.frustumCulled = bands.castShadow = false;
  for (const [o, colors] of [[balls, BODIES], [bands, BANDS]]) colors.forEach((c, i) => o.setColorAt(i, new THREE.Color(...c)));
  const trails = Array.from({ length: MAX }, () => { const o = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); o.frustumCulled = false; root.add(o); return o; });
  const mm = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), axis = new THREE.Vector3(1, 0, 0), size = new THREE.Vector3();
  // 木牌用兩條繩子掛在管口底下
  const signs = [[C.slab(1.84, 1.1, 0.16, 0.16).rotateX(Math.PI / 2), WOOD], [C.slab(1.68, 0.94, 0.1, 0.1).rotateX(Math.PI / 2), PLANK], [new THREE.CylinderGeometry(0.035, 0.035, 0.6, 8), CREAM], [new THREE.CylinderGeometry(0.035, 0.035, 0.6, 8), CREAM]].map(([geo, color]) => { const o = C.inst(geo, m(color), MAX, root); o.frustumCulled = o.receiveShadow = false; return o; }), words = [];
  const funnel = mesh(new THREE.CylinderGeometry(TUBE * 1.6, TUBE * 1.12, 0.42, 28, 1, true), m(YELLOW, { side: THREE.DoubleSide }), root);
  let built = 0;

  /** 換了一張格子：照新的大小重蓋 */
  function build() {
    const { layout, routes } = table, { plate: { x: mid, y: level, w: wide, h: high } } = layout, swap = (o, geo) => { o.geometry.dispose(); o.geometry = geo; }, plate = (w, h, d, r) => C.slab(w, h, d, r).rotateX(Math.PI / 2);
    built = table.builds; root.scale.setScalar(layout.k);
    swap(frame, plate(wide + 0.9, high + 0.9, 0.9, 1)); frame.position.set(mid, level, -0.75);
    swap(board, plate(wide, high, 0.06, 0.65)); board.position.set(mid, level, 0.12);
    swap(stand, K.slab(wide + 1.6, 3, 0.6, 0.7)); stand.position.set(mid, 0, 0);
    lever.root.position.set(...layout.lever, FACE); funnel.position.set(...layout.funnel, FACE);
    for (let i = 0; i < Math.max(routes.length, words.length); i++) {
      if (words[i]) words[i].plane.visible = i < routes.length;
      if (i >= routes.length) continue;
      words[i] ??= (() => { const t = textPlane(1.6, 0.88, ready); root.add(t.plane); return t; })();
      [-0.5, 0.5].forEach((dx, n) => signs[2 + n].setMatrixAt(i, mm.makeTranslation(layout.signs[i] + dx, ROPE_Y, FACE)));
    }
    for (const o of signs) { o.count = routes.length; o.instanceMatrix.needsUpdate = true; }
    swap(veil, geometry(tubeShape(layout.tubes, TUBE))); tubes.geometry = veil.geometry;
    layout.collars.forEach(([x, y], i) => collars.setMatrixAt(i, mm.compose(at.set(x, y, FACE), q.identity(), size.setScalar(TUBE))));
    collars.count = routes.length; collars.instanceMatrix.needsUpdate = true;
    routes.forEach(({ points }, i) => swap(trails[i], geometry(trailShape(points, TUBE))));
    trails.forEach((o, i) => { o.visible = i < routes.length; });
    balls.count = bands.count = routes.length;
  }

  /** 照這一刻擺好 */
  function place() {
    if (built !== table.builds) build();
    lever.pull(table.plunge);
    table.balls.forEach((ball, i) => { mm.compose(at.set(ball.x, ball.y, FACE), q.set(...ball.q), size.setScalar(ball.scale)); balls.setMatrixAt(i, mm); bands.setMatrixAt(i, mm); });
    balls.instanceMatrix.needsUpdate = bands.instanceMatrix.needsUpdate = true;
    table.trails.forEach(({ start, count, z, color }, i) => { const o = trails[i]; o.geometry.setDrawRange(start, count); o.position.z = z; o.material.color.setRGB(...color); });
    table.layout.signs.forEach((x, i) => {
      const { text, angle } = table.sign(i), { plane, write } = words[i], put = (dz) => at.set(0, 0, dz).applyQuaternion(q).add(size.set(x, SIGN_Y, FACE)); q.setFromAxisAngle(axis, angle);
      if (text !== null) write(text, INK, 150);
      put(0.3); plane.position.copy(at); plane.quaternion.copy(q);
      [0, 0.14].forEach((dz, n) => { put(dz); signs[n].setMatrixAt(i, mm.compose(at, q, size.setScalar(1))); });
    });
    for (const o of signs) o.instanceMatrix.needsUpdate = true;
  }
  const world = (points) => points.map((p) => root.localToWorld(new THREE.Vector3(...p)));

  return {
    moving: [root],
    /** 匯出給自己的引擎：每局重蓋的部分（板子、管子、走過的路、字）在 worker 裡做，只匯出它們的材質 */
    exports: () => {
      for (const [name, o] of Object.entries({ lever: lever.root, rod: lever.rod, spring: lever.spring, funnel, collars, balls, bands })) o.name = name;
      signs.forEach((o, i) => { o.name = `sign${i}`; });
      return { dyn: [{ o: root, role: "ladder", merge: true }], skip: [frame, board, stand, veil, tubes, ...trails, ...words.map((w) => w.plane)], mats: { ladderFrame: frame.material, ladderBoard: board.material, ladderStand: stand.material } };
    },
    /** 手拉了幾成；變成 0 就是放開 */
    pull: table.pull,
    /** 遊戲中：started 要發射的、done 已經揭曉的。回傳還有沒有在動、這次誰到底 */
    play(view, aspect, now, still) { const shown = table.play(view, aspect, now, still); place(); return shown; },
    /** 鏡頭要框的範圍（台座的座標） */
    get frame() { return table.frame; },
    /** 拉桿的左下與右上（世界座標） */
    lever: () => world(table.lever()),
    /** 排隊管子的入口與一顆彈珠的寬度（世界座標），畫面上的彈珠飛到這裡 */
    mouth: () => world(table.mouth()),
    /** 還沒開始：幾個人就幾條管子，太多只擺前幾條；now 給了就一顆一顆發射示範 */
    demo(people, now) { table.demo(people, now); place(); },
  };
}
