import * as THREE from "three";
import { createQuality } from "@/lib/three-quality";
import type { Insets } from "@/lib/hooks/useInsets";
import { COLS, ROWS, goalStation, obstacleAt, startStation, key, type Cell, type Game } from "@/lib/rail-rush/game";
import { aim, blend, clamp01, easeOut, eyeOf, mix, pose, smooth, type Pose } from "./shots";
import { OVERVIEW, createTour } from "./tour";
import { AZIMUTH, CENTER_Z, ELEVATION, HALF_H, HALF_W, IMPACT_MS, arriveMs, type Scene } from "./view";

const SKY = "#d3ecea";
const FILL = 1.1;
const UP = new THREE.Vector3(0, 1, 0);
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const at = ({ x, y }: Cell) => new THREE.Vector3(x - (COLS - 1) / 2, 0, y - (ROWS - 1) / 2);

export function createRailEngine(canvas: HTMLCanvasElement, { reducedMotion }: { reducedMotion: boolean }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(SKY);
  const scene = new THREE.Scene();
  // 天空：下緣跟霧同色，往上漸深
  const sky = new THREE.DataTexture(new Uint8Array([SKY, SKY, "#a9d8e8", "#7fc0e0"].flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(255))), 1, 4);
  sky.colorSpace = THREE.SRGBColorSpace;
  sky.magFilter = THREE.LinearFilter;
  sky.needsUpdate = true;
  scene.background = sky;
  const fog = (scene.fog = new THREE.Fog(SKY, 1000, 2000));
  scene.add(new THREE.HemisphereLight("#ffffff", "#9a96c8", 1.9));
  const sun = new THREE.DirectionalLight("#fff4df", 1.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  // 效能好的裝置照 DPR；記憶體小或跑不動才降畫布像素與陰影（lib/three-quality.ts）
  const quality = createQuality(renderer, { cap: 2, lights: [sun], scene });
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  /** 運鏡時從鏡頭旁邊補光，逆光的車頭才看得清楚 */
  const fill = new THREE.DirectionalLight("#ffe9c9", 0);
  scene.add(fill, fill.target);
  /** 近拍時陰影範圍縮到主角附近，影子才不會糊成一塊一塊 */
  const lightUp = (center: THREE.Vector3, reach: number) => {
    sun.target.position.copy(center);
    sun.position.copy(center).add(v3(-9, 18, 7));
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach * 0.78, bottom: -reach * 0.78 });
    sun.shadow.camera.updateProjectionMatrix();
  };
  lightUp(v3(0, 0, 0), 18);
  const camera = new THREE.OrthographicCamera(-HALF_W, HALF_W, HALF_H, -HALF_H, 0.1, 100);
  const flat = Math.cos(ELEVATION) * 30;
  camera.position.set(flat * Math.sin(AZIMUTH), Math.sin(ELEVATION) * 30, CENTER_Z + flat * Math.cos(AZIMUTH));
  camera.lookAt(0, 0, CENTER_Z);
  /** 運鏡用的透視鏡頭；遊戲中一律用上面的平行鏡頭，按鈕格才對得準 */
  const film = new THREE.PerspectiveCamera();
  let size = { width: 1, height: 1 };
  const NONE: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  /** 設定頁裡頂列、設定卡與標題蓋住的四邊：巡禮照剩下那塊取景，按開始後隨著搖鏡慢慢還原 */
  let inset = NONE;
  let framed = NONE;
  const frameIn = (around: Insets, k = 1) => {
    framed = { top: around.top * k, right: around.right * k, bottom: around.bottom * k, left: around.left * k };
    const width = Math.max(1, size.width - framed.left - framed.right), height = Math.max(1, size.height - framed.top - framed.bottom);
    film.setViewOffset(width, height, -framed.left, -framed.top, size.width, size.height);
    return width / height;
  };
  let tour: ReturnType<typeof createTour> | null = null;
  let toured = 0;

  // ---------- 共用的幾何小工具 ----------
  const materials = new Map<string, THREE.MeshLambertMaterial>();
  const mat = (color: string) => {
    let m = materials.get(color);
    if (!m) materials.set(color, (m = new THREE.MeshLambertMaterial({ color, flatShading: true })));
    return m;
  };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mesh = (geo: THREE.BufferGeometry, color: string, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, mat(color));
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const box = (w: number, h: number, d: number, color: string, parent: THREE.Object3D, x: number, y: number, z: number) =>
    mesh(new THREE.BoxGeometry(w, h, d), color, parent, x, y, z);
  const cylinder = (top: number, bottom: number, h: number, color: string, parent: THREE.Object3D, x: number, y: number, z: number, seg = 12) =>
    mesh(new THREE.CylinderGeometry(top, bottom, h, seg), color, parent, x, y, z);
  const group = (parent: THREE.Object3D = scene) => {
    const g = new THREE.Group();
    parent.add(g);
    return g;
  };
  const dispose = (o: THREE.Object3D) => {
    o.traverse((child) => child instanceof THREE.Mesh && child.geometry.dispose());
    o.removeFromParent();
  };

  // ---------- 地面：整片棋盤格，2×2 的貼圖一直重複，格線跟地圖格對齊 ----------
  const light = [0x80, 0xcb, 0xa7, 255];
  const dark = [0x76, 0xc2, 0x9e, 255];
  const checker = new THREE.DataTexture(new Uint8Array([...light, ...dark, ...dark, ...light]), 2, 2);
  checker.colorSpace = THREE.SRGBColorSpace;
  checker.wrapS = checker.wrapT = THREE.RepeatWrapping;
  checker.repeat.set(100, 100);
  checker.needsUpdate = true;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ map: checker }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = 0.5; // 欄數是偶數、列數是奇數，直向要挪半格才對得上
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------- 樹與石頭 ----------
  const turned = (o: THREE.Object3D) => {
    o.rotation.y = rnd() * 6;
    return o;
  };
  const pine = (g: THREE.Object3D, k: number, x = 0, z = 0) => {
    turned(cylinder(0.09 * k, 0.11 * k, 0.4 * k, "#9b6f4c", g, x, 0.2 * k, z, 6));
    turned(mesh(new THREE.ConeGeometry(0.46 * k, 0.65 * k, 6), "#3f9a6c", g, x, 0.65 * k, z));
    turned(mesh(new THREE.ConeGeometry(0.33 * k, 0.55 * k, 6), "#4fb07c", g, x, 1.02 * k, z));
  };
  const tree = (g: THREE.Group, cell: Cell) => {
    g.position.copy(at(cell)).add(new THREE.Vector3(rnd() * 0.2 - 0.1, 0, rnd() * 0.2 - 0.1));
    const t = rnd(), k = 0.7 + rnd() * 0.35;
    if (t < 0.34) pine(g, k);
    else if (t < 0.62) {
      cylinder(0.1 * k, 0.13 * k, 0.5 * k, "#9b6f4c", g, 0, 0.25 * k, 0, 6);
      turned(mesh(new THREE.IcosahedronGeometry(0.42 * k, 0), "#62b56c", g, 0, 0.78 * k, 0));
      turned(mesh(new THREE.IcosahedronGeometry(0.26 * k, 0), "#7cc67a", g, 0.16 * k, 1.05 * k, 0.05));
    } else if (t < 0.8) {
      cylinder(0.08 * k, 0.1 * k, 0.36 * k, "#9b6f4c", g, 0, 0.18 * k, 0, 6);
      turned(mesh(new THREE.IcosahedronGeometry(0.32 * k, 0), "#4aa874", g, 0, 0.86 * k, 0)).scale.y = 1.8;
    } else {
      pine(g, 0.72, -0.18, -0.12);
      pine(g, 0.54, 0.22, 0.16);
    }
  };
  const polygon = (cx: number, cz: number, n: number, radius: number) => {
    const turn = rnd() * 6.28;
    return Array.from({ length: n }, (_, i) => {
      const a = turn + ((i + rnd() * 0.6) / n) * 6.28, r = radius * (0.82 + rnd() * 0.3);
      return new THREE.Vector2(cx + Math.cos(a) * r, -(cz + Math.sin(a) * r));
    });
  };
  const slab = (g: THREE.Object3D, points: THREE.Vector2[], y: number, height: number, color: string) => {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
      depth: height, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 1,
    }).rotateX(-Math.PI / 2);
    mesh(geo, color, g, 0, y, 0);
  };
  /** 十二面體，每個角微微凸出或凹入；同一個角在各面用同一個值（先取兩位小數）才不會裂開 */
  const bumpy = (sx: number, sy: number, sz: number) => {
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const corners = geo.attributes.position;
    const salt = rnd() * 99;
    const v = new THREE.Vector3();
    for (let i = 0; i < corners.count; i++) {
      v.fromBufferAttribute(corners, i);
      const [a, b, c] = v.toArray().map((n) => Math.round(n * 100));
      v.multiplyScalar(0.9 + (Math.abs(Math.sin(a * 12.9 + b * 78.2 + c * 37.7 + salt) * 43758.5) % 1) * 0.2);
      corners.setXYZ(i, v.x, v.y, v.z);
    }
    return geo.scale(sx, sy, sz);
  };
  /** 稜角大岩與疊層岩兩種，大小、凹凸、角度各自不同。pull 是往隔壁石頭靠過去的位移，靠近了就自然嵌在一起 */
  const rock = (g: THREE.Group, cell: Cell, pull: THREE.Vector3, besideLayered: boolean) => {
    g.position.copy(at(cell)).add(pull);
    const size = 0.82 + rnd() * 0.36;
    const tall = rnd() < 0.4;
    g.userData.layered = rnd() < (besideLayered ? 0.2 : 0.5); // 隔壁已經是疊層岩就少出一顆，才不會整塊都一樣
    if (g.userData.layered) {
      // 上層不置中，往隨機一邊偏
      const lean = rnd() * 6.28, off = 0.05 + rnd() * 0.09;
      const x = Math.cos(lean) * off, z = Math.sin(lean) * off;
      const h = 0.16 + rnd() * 0.16, h2 = 0.12 + rnd() * 0.12;
      slab(g, polygon(0, 0, 7, 0.48 * size), 0.07, h, "#b9b1d4");
      slab(g, polygon(x, z, 6, (0.29 + rnd() * 0.07) * size), 0.15 + h, h2, "#d3cde9");
      if (tall) slab(g, polygon(x * 1.6, z * 1.6, 5, 0.18 * size), 0.22 + h + h2, 0.14, "#b9b1d4");
      return;
    }
    const r = (tall ? 0.58 : 0.52) * size, high = (tall ? 0.66 + rnd() * 0.2 : 0.36 + rnd() * 0.14) * size;
    turned(mesh(bumpy(r, high, r * 0.92), "#b9b1d4", g, 0, high * 0.55, 0));
  };

  // ---------- 鐵軌：每格畫「從哪一邊進、往哪一邊出」 ----------
  const direction = (a: Cell, b: Cell) => new THREE.Vector3(b.x - a.x, 0, b.y - a.y);
  const ends = (path: Cell[], i: number) => {
    const into = i > 0 ? direction(path[i - 1], path[i]) : direction(path[0], path[1]);
    const out = i < path.length - 1 ? direction(path[i], path[i + 1]) : into.clone();
    return { into, out };
  };
  /** 這格軌道上 u（0 入口–1 出口）的位置與方向 */
  const along = (path: Cell[], i: number, u: number) => {
    const { into, out } = ends(path, i);
    const center = at(path[i]);
    const a = center.clone().addScaledVector(into, -0.5), b = center.clone().addScaledVector(out, 0.5);
    const position = a.clone().multiplyScalar((1 - u) ** 2).addScaledVector(center, 2 * u * (1 - u)).addScaledVector(b, u * u);
    const heading = center.clone().sub(a).multiplyScalar(1 - u).add(b.sub(center).multiplyScalar(u)).normalize();
    return { position, heading };
  };
  const rails: THREE.Group[] = [];
  const drawRail = (path: Cell[], i: number) => {
    const g = group();
    const piece = (u: number, w: number, h: number, d: number, color: string, side: number, y: number) => {
      const { position, heading } = along(path, i, u);
      const o = box(w, h, d, color, g, position.x - heading.z * side, y, position.z + heading.x * side);
      o.rotation.y = -Math.atan2(heading.z, heading.x);
    };
    for (const u of [0.17, 0.5, 0.83]) piece(u, 0.13, 0.06, 0.72, "#a8744c", 0, 0.04);
    for (const side of [-0.22, 0.22]) for (let k = 0; k < 6; k++) piece((k + 0.5) / 6, 0.2, 0.07, 0.08, "#3b4560", side, 0.1);
    return g;
  };

  // ---------- 車站 ----------
  const station = (cells: Cell[], roof: string, flag: string) => {
    const g = group();
    g.position.copy(at(cells[0])).add(new THREE.Vector3(0.5, 0, 0));
    box(2, 0.18, 0.95, "#cdc6dd", g, 0, 0.09, 0);
    box(1.4, 0.7, 0.68, "#f5dcb0", g, 0, 0.5, 0);
    for (const [z, tilt] of [[-0.21, -0.5], [0.21, 0.5]]) box(1.62, 0.1, 0.54, roof, g, 0, 1.0, z).rotation.x = tilt;
    box(0.26, 0.4, 0.04, "#4a3028", g, -0.3, 0.38, 0.35);
    box(0.28, 0.22, 0.04, "#7fc4e8", g, 0.3, 0.57, 0.35);
    box(0.06, 1.3, 0.06, "#3b4560", g, 0.9, 0.83, 0.3);
    box(0.42, 0.26, 0.04, flag, g, 1.14, 1.33, 0.3);
    return g;
  };

  // ---------- 火車 ----------
  const wheels = (g: THREE.Group) => {
    for (const x of [-0.25, 0.25])
      for (const z of [-0.3, 0.3]) cylinder(0.13, 0.13, 0.09, "#22203a", g, x, 0.27, z).rotation.x = Math.PI / 2;
  };
  const car = (build: (g: THREE.Group) => void) => {
    const g = group();
    wheels(g);
    build(g);
    return g;
  };
  const train = [
    car((g) => {
      box(0.9, 0.16, 0.56, "#3b4560", g, 0, 0.4, 0);
      box(0.4, 0.58, 0.58, "#e2583a", g, -0.23, 0.76, 0);
      box(0.5, 0.1, 0.66, "#f2c14e", g, -0.23, 1.1, 0);
      cylinder(0.22, 0.22, 0.5, "#e2583a", g, 0.19, 0.68, 0).rotation.z = Math.PI / 2;
      cylinder(0.24, 0.24, 0.07, "#3b4560", g, 0.42, 0.68, 0).rotation.z = Math.PI / 2;
      cylinder(0.1, 0.1, 0.06, "#ffe9a8", g, 0.47, 0.7, 0).rotation.z = Math.PI / 2;
      cylinder(0.11, 0.08, 0.28, "#3b4560", g, 0.29, 1.02, 0);
      box(0.1, 0.13, 0.45, "#f2c14e", g, 0.47, 0.42, 0);
    }),
    car((g) => {
      box(0.82, 0.14, 0.56, "#3b4560", g, 0, 0.4, 0);
      box(0.76, 0.28, 0.54, "#4a86c9", g, 0, 0.61, 0);
      for (const [z, y] of [[-0.14, 0.82], [0.11, 0.82], [-0.02, 0.99]]) cylinder(0.1, 0.1, 0.64, "#a8744c", g, 0, y, z, 8).rotation.z = Math.PI / 2;
    }),
    car((g) => {
      box(0.82, 0.14, 0.56, "#3b4560", g, 0, 0.4, 0);
      box(0.76, 0.28, 0.54, "#f2c14e", g, 0, 0.61, 0);
      for (let i = 0; i < 5; i++) turned(box(0.22, 0.19, 0.22, "#c9bfe4", g, -0.2 + rnd() * 0.4, 0.83, -0.12 + rnd() * 0.24));
    }),
  ];
  const puffs = reducedMotion ? [] : [0, 1, 2].map(() => mesh(new THREE.IcosahedronGeometry(0.2, 0), "#ffffff", scene));

  puffs.forEach((puff) => (puff.castShadow = false)); // 煙飄出畫面後地上才不會留一塊沒來由的影子

  // ---------- 狀態同步與每幀動畫 ----------
  let obstacles = new Map<number, THREE.Group>();
  let stations: THREE.Group[] = [];
  let path: Cell[] = [];
  let goal = "";
  let shown = 0;
  let from = 0;
  let to = 0;
  let movedAt = 0;
  let stepMs = 1;
  let debris: { o: THREE.Mesh; v: THREE.Vector3; age: number }[] = [];
  let current: Scene = "play";
  let sceneAt = 0;
  let last: Pose | null = null;
  /** 上一個場景結束時的鏡頭，從那裡接著搖過來 */
  let before: Pose | null = null;
  let beforeInset = NONE;
  let cut = "";
  let goalCell: Cell = { x: 0, y: 0 };
  let run = { from: 0, ms: 1 };
  /** 軌道盡頭正前方擋著的東西；沒有就是衝出軌道 */
  let wall: { solid: boolean; tree: THREE.Group | null; rock: THREE.Group | null } = { solid: false, tree: null, rock: null };
  /** 鏡頭在軌道的哪一側，火車也往這側翻：先挑空的，都一樣就挑向陽面 */
  let lit = 1;
  let boomed = false;

  const reset = (game: Game) => {
    obstacles.forEach(dispose);
    rails.splice(0).forEach(dispose);
    stations.forEach(dispose);
    obstacles = new Map();
    const rocks = new Map(game.obstacles.filter((o) => o.kind === "rock").map((o) => [key(o.cell), o]));
    for (const o of game.obstacles) {
      seed = 1000 + o.id * 97 + o.cell.x * 31 + o.cell.y;
      rnd(); // 種子小的時候第一個亂數永遠偏小，丟掉
      const g = group();
      g.userData.debris = o.kind === "tree" ? "#e0b07c" : "#cfc8e6";
      if (o.kind === "tree") tree(g, o.cell);
      else {
        const pull = new THREE.Vector3();
        let besideLayered = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const beside = rocks.get(key({ x: o.cell.x + dx, y: o.cell.y + dy }));
          if (!beside) continue;
          const joined = (o.id * beside.id + o.id + beside.id) % 5 < 3; // 兩邊算出來一樣；約六成靠在一起，其餘留縫
          pull.add(new THREE.Vector3(dx, 0, dy).multiplyScalar(joined ? 0.15 : -0.07));
          besideLayered ||= !!obstacles.get(beside.id)?.userData.layered;
        }
        rock(g, o.cell, pull, besideLayered);
      }
      obstacles.set(o.id, g);
    }
    stations = [station(startStation, "#3f6fc4", "#f2c14e"), station(goalStation(game.goal), "#e2583a", "#e2583a")];
    // 終點站前的軌道一開始就在
    stations.push(...[0, 1].map((i) => drawRail([game.goal, { x: game.goal.x + 1, y: game.goal.y }], i)));
    path = [];
    shown = from = to = game.head;
  };

  const burst = (center: THREE.Vector3, color: string, count = 10) => {
    for (let i = 0; i < count; i++) {
      const size = 0.07 + Math.random() * 0.09, spread = () => Math.random() * 0.5 - 0.25;
      const o = mesh(new THREE.BoxGeometry(size, size, size), color, scene, center.x + spread(), 0.4 + spread(), center.z + spread());
      debris.push({ o, v: new THREE.Vector3(Math.random() * 4 - 2, 2 + Math.random() * 2.5, Math.random() * 4 - 2), age: 0 });
    }
  };

  const sync = (game: Game, next: { stepMs: number; fresh: boolean; scene: Scene }) => {
    const id = `${key(game.goal)}`;
    if (next.fresh || id !== goal) {
      goal = id;
      reset(game);
    }
    const alive = new Set(game.obstacles.map((o) => o.id));
    obstacles.forEach((g, obstacle) => {
      if (alive.has(obstacle)) return;
      if (!reducedMotion) burst(g.position, g.userData.debris);
      dispose(g);
      obstacles.delete(obstacle);
    });
    if (game.path.length !== path.length) {
      // 上一格可能從直線變成轉彎，連它一起重畫
      const start = Math.max(0, path.length - 1);
      rails.splice(start).forEach(dispose);
      path = game.path;
      for (let i = start; i < path.length; i++) rails.push(drawRail(path, i));
    }
    if (game.head !== to) {
      from = shown;
      to = game.head;
      movedAt = performance.now();
      stepMs = next.stepMs;
    }
    if (next.fresh || next.scene !== current) {
      before = next.fresh ? null : (last ?? playPose());
      beforeInset = framed;
      tour = null;
      toured = 0;
      current = next.scene;
      sceneAt = performance.now();
      cut = "";
      boomed = false;
      goalCell = game.goal;
      run = { from: shown, ms: arriveMs(path.length - 1 - game.head) };
      if (current === "crash") {
        const a = path[path.length - 2], b = path[path.length - 1];
        const ahead = { x: 2 * b.x - a.x, y: 2 * b.y - a.y };
        const hit = obstacleAt(game, ahead);
        const body = (hit && obstacles.get(hit.id)) ?? null;
        const house = [...startStation, ...goalStation(game.goal)].some((c) => key(c) === key(ahead));
        wall = { solid: !!hit || house, tree: hit?.kind === "tree" ? body : null, rock: hit?.kind === "rock" ? body : null };
        const dx = b.x - a.x, dy = b.y - a.y;
        const crowd = (side: number) =>
          [0, 1, 2].filter((i) => obstacleAt(game, { x: b.x + dx * i - dy * side, y: b.y + dy * i + dx * side })).length;
        const sunny = dy * 9 + dx * 7 > 0 ? 1 : -1;
        lit = crowd(sunny) <= crowd(-sunny) ? sunny : -sunny;
      }
    }
  };

  const place = (o: THREE.Group, t: number) => {
    const clamped = Math.max(-0.4, Math.min(path.length - 0.6, t));
    const i = Math.max(0, Math.min(path.length - 1, Math.round(clamped)));
    const { position, heading } = along(path, i, clamped - i + 0.5);
    o.position.copy(position);
    o.rotation.set(0, -Math.atan2(heading.z, heading.x), 0);
  };

  // ---------- 運鏡 ----------
  /** 跟平行鏡頭畫面幾乎一樣的超長鏡頭，運鏡的起點與終點 */
  const playPose = (): Pose => {
    camera.updateMatrixWorld();
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    return {
      look: v3(0, 0, CENTER_Z)
        .addScaledVector(right, (camera.left + camera.right) / 2)
        .addScaledVector(up, (camera.top + camera.bottom) / 2),
      azimuth: AZIMUTH,
      elevation: ELEVATION,
      height: camera.top - camera.bottom,
      fov: 2,
    };
  };
  /** 軌道上第 t 格；超過盡頭就沿最後的方向延伸 */
  const onTrack = (t: number) => {
    const i = Math.max(0, Math.min(path.length - 1, Math.round(t)));
    const { position, heading } = along(path, i, clamp01(t - i + 0.5));
    const over = t - (path.length - 0.5);
    return { position: over > 0 ? position.addScaledVector(heading, over) : position, heading };
  };
  /** width：鏡頭到主角之間要淨空多寬 */
  type Shot = { name: string; eye: THREE.Vector3; look: THREE.Vector3; fov: number; width?: number };

  /** 進站：鏡頭在車頭前方的軌道上倒退著拍，最後切到月台盡頭等它開過來停下 */
  const arriveShot = (seconds: number): Shot => {
    const end = path.length - 1;
    const engine = train[0].position;
    if (end - shown < 4.2 && seconds > 2.6) {
      const stop = onTrack(end).position;
      const k = easeOut((seconds - run.ms / 1000) / 2 + 1);
      return {
        name: "platform",
        eye: stop.clone().add(v3(mix(4.6, 3.5, k), mix(0.7, 1, k), mix(1.5, 1.9, k))),
        look: engine.clone().lerp(stop, 0.55).add(v3(-0.2, 0.75, -0.35)),
        fov: 38,
      };
    }
    // 取前方一小段的平均，過彎時鏡頭才不會急轉
    const ahead = v3(0, 0, 0), heading = v3(0, 0, 0);
    for (let i = 0; i < 9; i++) {
      const p = onTrack(shown + 2.4 + i * 0.35);
      ahead.addScaledVector(p.position, 1 / 9);
      heading.add(p.heading);
    }
    heading.normalize();
    ahead.add(v3(-heading.z, 0, heading.x).multiplyScalar(0.9));
    const away = ahead.clone().sub(engine).setY(0);
    if (away.length() < 2.8) ahead.copy(engine).addScaledVector(away.lengthSq() > 0.01 ? away.normalize() : heading, 2.8);
    return { name: "chase", eye: ahead.setY(1), look: engine.clone().add(v3(0, 0.7, 0)), fov: 42 };
  };

  /** 軌道盡頭的位置與方向 */
  const brink = () => {
    const { position, heading } = onTrack(path.length - 1);
    return { position, heading, side: v3(-heading.z, 0, heading.x) };
  };
  /** 出事：貼地低角度看它衝過來 → 慢動作翻覆或撞上 → 升高看整個現場 */
  const crashShot = (seconds: number): Shot => {
    const { position, heading, side } = brink();
    const wreck = position.clone().addScaledVector(heading, wall.solid ? 0 : 0.9);
    if (seconds < 3.5) {
      const k = easeOut(seconds / 3.5);
      const [front, beside] = wall.solid ? [1.5, 3.4] : [4.1, 2.1];
      return {
        name: "ground",
        eye: position.clone().addScaledVector(heading, front).addScaledVector(side, lit * mix(beside + 0.7, beside, k)).setY(mix(0.4, 0.7, k)),
        look: train[0].position.clone().lerp(wreck, 0.6).setY(0.6),
        fov: 40,
        width: 1.8,
      };
    }
    const k = smooth((seconds - 3.5) / 3.2);
    return {
      name: "aftermath",
      eye: wreck.clone().addScaledVector(heading, -mix(1.2, 2.2, k)).addScaledVector(side, lit * mix(3.2, 4.6, k)).setY(mix(2.4, 5.2, k)),
      look: train[0].position.clone().lerp(position, 0.4).setY(0.3),
      fov: 46,
      width: 1.8,
    };
  };

  const tip = new THREE.Quaternion();
  const level = new THREE.Quaternion();
  /** 把一節車放到 t 格、偏 off，再繞著地上的 pivot 側翻（roll）或翹起（pitch） */
  const wreck = (o: THREE.Group, t: number, off: number, yaw: number, roll: number, pitch: number, pivot: THREE.Vector3) => {
    const { position, heading } = onTrack(t);
    const facing = -Math.atan2(heading.z, heading.x) + yaw;
    level.setFromAxisAngle(UP, facing);
    tip.setFromEuler(new THREE.Euler(roll, facing, pitch, "YXZ"));
    o.quaternion.copy(tip);
    o.position
      .copy(position)
      .add(v3(-heading.z, 0, heading.x).multiplyScalar(off))
      .add(pivot.clone().applyQuaternion(level))
      .sub(pivot.clone().applyQuaternion(tip));
  };
  const crash = (seconds: number) => {
    const end = path.length - 1;
    const impact = IMPACT_MS / 1000;
    const back = Math.min(2.6, end - 1.7);
    if (seconds < impact) {
      // 倒回前幾格再衝一次，看得到它怎麼出事
      shown = end + 0.1 - back * (1 - seconds / impact);
      train.forEach((o, i) => place(o, shown - i * 1.02));
      return;
    }
    const { position, heading } = brink();
    const q = clamp01((seconds - impact) / 1.7), slide = easeOut(q);
    if (wall.solid) {
      const jolt = Math.sin(Math.min(1, q * 2.2) * Math.PI) * 0.22;
      const climb = (wall.tree ? 0.16 : 0.34) * easeOut(q * 2) + jolt;
      wreck(train[0], end + 0.1 + 0.12 * slide, 0, lit * 0.22 * slide, 0, climb, v3(-0.4, 0, 0));
      wreck(train[1], end - 0.92 + 0.14 * slide, lit * 0.3 * slide, -lit * 0.75 * slide, lit * jolt * 0.8, 0, v3(0, 0, lit * 0.34));
      wreck(train[2], end - 1.94 + 0.2 * slide, -lit * 0.12 * slide, lit * 0.4 * slide, 0, 0, v3(0, 0, 0));
      if (wall.tree) wall.tree.quaternion.setFromAxisAngle(v3(heading.z, 0, -heading.x), 1.2 * clamp01(q * 1.5) ** 2);
    } else {
      const fall = clamp01((q - 0.12) / 0.5) ** 2;
      const bounce = Math.sin(clamp01((q - 0.62) / 0.3) * Math.PI) * 0.12;
      wreck(train[0], end + 0.1 + 1.35 * slide, lit * 0.4 * slide, -lit * 0.6 * slide, lit * (1.5 * fall - bounce), 0, v3(0, 0, lit * 0.26)); // 翻倒後稍微陷進草地
      wreck(train[1], end - 0.92 + 1.15 * slide, -lit * 0.1 * slide, lit * 0.45 * slide, lit * Math.sin(q * Math.PI) * 0.35, 0, v3(0, 0, lit * 0.34));
      wreck(train[2], end - 1.94 + 1.05 * slide, 0, -lit * 0.14 * slide, 0, 0, v3(0, 0, 0));
      // 滑過去的路上有樹石就撞碎，不會穿過去
      obstacles.forEach((g) => {
        if (!g.visible || Math.hypot(g.position.x - train[0].position.x, g.position.z - train[0].position.z) > 0.8) return;
        burst(g.position, g.userData.debris);
        g.scale.setScalar(0);
        g.visible = false;
      });
    }
    if (!boomed) {
      boomed = true;
      const point = position.clone().addScaledVector(heading, 0.55);
      burst(point, "#a8825c", 16);
      burst(point, "#f3ead8", 12);
      if (wall.tree) burst(point, "#62b56c", 12);
      if (wall.rock) burst(point, "#cfc8e6", 12);
    }
  };

  /** 擋在鏡頭和主角中間的樹石先收起來；換鏡頭時直接切，跟拍時慢慢縮 */
  const clearView = (shot: Shot | null, dt: number, instant: boolean) => {
    obstacles.forEach((g) => {
      let show = 1;
      if (shot && g !== wall.tree && g !== wall.rock) {
        const dx = shot.look.x - shot.eye.x, dz = shot.look.z - shot.eye.z;
        const u = clamp01(((g.position.x - shot.eye.x) * dx + (g.position.z - shot.eye.z) * dz) / (dx * dx + dz * dz));
        const gap = Math.hypot(shot.eye.x + dx * u - g.position.x, shot.eye.z + dz * u - g.position.z);
        if (gap < Math.max(1.1, 0.75 * (shot.width ?? 1)) * mix(1, 0.7, u) && mix(shot.eye.y, shot.look.y, u) < 2.4) show = 0;
      }
      if (shot && !instant) show = Math.min(show, g.userData.shown ?? 1); // 同一顆鏡頭裡收掉的不會又冒出來
      g.userData.shown = show;
      const k = instant ? show : mix(g.scale.x, show, Math.min(1, dt * 9));
      g.scale.setScalar(Math.abs(k - show) < 0.01 ? show : k);
      g.visible = g.scale.x > 0.01;
    });
  };

  /** 這一幀用哪個鏡頭 */
  const shoot = (now: number, dt: number): THREE.Camera => {
    const seconds = (now - sceneAt) / 1000;
    const craning = before && seconds < 2.6;
    if (current === "ready") {
      const aspect = frameIn(inset);
      if (!tour) {
        const route = (tour = createTour(train[0].position, at(goalCell), aspect));
        obstacles.forEach((g) => {
          g.visible = !route.blocks(g.position);
          g.scale.setScalar(g.visible ? 1 : 0);
        });
        lightUp(v3(0, 0, 0), 18);
      }
      toured = reducedMotion ? OVERVIEW : tour.advance(toured, dt);
      last = tour.at(toured);
      cut = "ready";
      fill.intensity = FILL;
      fill.position.copy(eyeOf(last)).setY(eyeOf(last).y + 2);
      fill.target.position.copy(last.look);
      aim(film, fog, last, aspect);
      return film;
    }
    if (reducedMotion || (current === "play" && !craning)) {
      if (cut !== "play") {
        cut = "play";
        wall = { solid: false, tree: null, rock: null };
        lightUp(v3(0, 0, 0), 18);
        clearView(null, 0, true);
      }
      fill.intensity = 0;
      fog.near = 1000;
      fog.far = 2000;
      last = null;
      framed = NONE;
      return camera;
    }
    if (current === "play") {
      const k = smooth(seconds / 2.6);
      if (k > 0.35) clearView(null, dt, false); // 鏡頭升高了才讓收掉的樹石長回來，不會擋在眼前
      fill.intensity = FILL * (1 - k);
      last = blend(before!, playPose(), k);
      aim(film, fog, last, frameIn(beforeInset, 1 - k));
      return film;
    }
    const aspect = frameIn(NONE);
    const shot = current === "arrive" ? arriveShot(seconds) : crashShot(seconds);
    const swoop = current === "arrive" && before && seconds < 2.4;
    clearView(shot, dt, cut !== shot.name && !swoop);
    cut = shot.name;
    lightUp(shot.look.clone().setY(0), 9);
    last = pose(shot.eye, shot.look, shot.fov, aspect);
    if (swoop) last = blend(before!, last, smooth(seconds / 2.4));
    // 手持感的微晃；撞擊那一刻大力震一下
    const hit = current === "crash" ? seconds - IMPACT_MS / 1000 : -1;
    const shake = hit > 0 ? Math.exp(-hit * 4) * 0.16 : 0;
    last.look.add(v3(0, Math.sin(now / 900) * 0.012 + Math.sin(now / 23) * shake, Math.sin(now / 1300) * 0.015 + Math.sin(now / 31) * shake));
    fill.intensity = FILL * (swoop ? smooth(seconds / 2.4) : 1);
    fill.position.copy(shot.eye).setY(shot.eye.y + 2);
    fill.target.position.copy(shot.look);
    aim(film, fog, last, aspect);
    return film;
  };

  /** 起步加速、中段等速、後段慢慢煞停 */
  const cruise = (u: number) => {
    const a = 0.2, b = 0.5, peak = 1 / (1 - a / 2 - b / 2);
    if (u < a) return (peak * u * u) / (2 * a);
    if (u < 1 - b) return peak * (u - a / 2);
    return 1 - (peak * (1 - Math.min(1, u)) ** 2) / (2 * b);
  };

  let frame = 0;
  let lastFrame = performance.now();
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const seconds = (now - sceneAt) / 1000;
    let dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    quality.frame(now);
    if (path.length > 1) {
      if (current === "crash") crash(reducedMotion ? 99 : seconds);
      else {
        if (reducedMotion) shown = to;
        else if (current === "arrive") shown = mix(run.from, path.length - 1, cruise((now - sceneAt) / run.ms));
        else shown = from + (to - from) * Math.min(1, (now - movedAt) / stepMs);
        train.forEach((o, i) => place(o, shown - i * 1.02));
      }
      const wrecked = current === "crash" && seconds >= IMPACT_MS / 1000;
      puffs.forEach((puff, i) => {
        puff.visible = !wrecked; // 出軌或撞上就熄火，不再冒蒸汽
        const age = (now / 900 + i / 3) % 1;
        const { heading } = onTrack(shown);
        puff.position.copy(train[0].position).addScaledVector(heading, 0.29 - age * 0.9).setY(train[0].position.y + 1.25 + age * 1.1);
        puff.scale.setScalar((0.4 + age) * (1 - age ** 4));
      });
    }
    const view = shoot(now, dt);
    if (current === "crash" && seconds > IMPACT_MS / 1000 && seconds < 2.9) dt *= 0.35; // 慢動作
    debris = debris.filter((d) => {
      d.v.y -= 12 * dt;
      d.o.position.addScaledVector(d.v, dt);
      d.o.rotation.x += dt * 6;
      d.age += dt;
      if (d.age < 0.7) return true;
      dispose(d.o);
      return false;
    });
    if (view === film) {
      // 天空的淡色對齊地平線，遠處的霧才接得起來，不會有一條硬邊
      const far = film.getWorldDirection(v3(0, 0, 0)).setY(0).normalize().multiplyScalar(1e4).add(film.position);
      sky.offset.y = 0.375 - (far.project(film).y + 1) / 2;
    }
    renderer.render(scene, view);
  };
  frame = requestAnimationFrame(loop);

  return {
    sync,
    /** 畫布鋪滿整塊；play 是地圖按鈕格在畫布裡的位置，鏡頭讓棋盤剛好對上它 */
    resize: (width: number, height: number, play: { left: number; top: number; width: number }, covered: Insets) => {
      if (!width || !height || !play.width) return;
      const unit = (2 * HALF_W) / play.width;
      camera.left = -HALF_W - play.left * unit;
      camera.right = camera.left + width * unit;
      camera.top = HALF_H + play.top * unit;
      camera.bottom = camera.top - height * unit;
      camera.updateProjectionMatrix();
      size = { width, height };
      inset = covered;
      tour = null;
      quality.size(width, height);
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      quality.dispose();
      dispose(scene);
      materials.forEach((m) => m.dispose());
      checker.dispose();
      sky.dispose();
      ground.material.dispose();
      renderer.dispose();
    },
  };
}
