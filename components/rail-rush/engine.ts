// 鋪軌大作戰的 three.js 畫法：造型照 models.ts、動畫與運鏡照 director.ts（自己的引擎 components/rail-rush-lite 用同一份）
import * as THREE from "three";
import { createQuality } from "@/lib/three-quality";
import type { Insets } from "@/lib/hooks/useInsets";
import { PLAY_CAMERA, SUN, createDirector, type Body } from "./director";
import { LOOK, PUFF, SLAB_BEVEL, bump, trainModel, type Part, type Shape } from "./models";
import { lens, eyeOf } from "./shots";

export function createRailEngine(canvas: HTMLCanvasElement, { reducedMotion }: { reducedMotion: boolean }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(LOOK.sky[0]);
  const scene = new THREE.Scene();
  // 天空：下緣跟霧同色，往上漸深
  const sky = new THREE.DataTexture(new Uint8Array(LOOK.sky.flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(255))), 1, 4);
  sky.colorSpace = THREE.SRGBColorSpace;
  sky.magFilter = THREE.LinearFilter;
  sky.needsUpdate = true;
  scene.background = sky;
  const fog = (scene.fog = new THREE.Fog(LOOK.sky[0], 1000, 2000));
  scene.add(new THREE.HemisphereLight(LOOK.hemi.sky, LOOK.hemi.ground, LOOK.hemi.intensity));
  const sun = new THREE.DirectionalLight(LOOK.sun.color, LOOK.sun.intensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(LOOK.sun.shadow, LOOK.sun.shadow);
  // 效能好的裝置照 DPR；記憶體小或跑不動才降畫布像素與陰影（lib/three-quality.ts）
  const quality = createQuality(renderer, { cap: 2, lights: [sun], scene });
  sun.shadow.normalBias = LOOK.sun.normalBias;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(LOOK.fill, 0);
  scene.add(fill, fill.target);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, PLAY_CAMERA.near, PLAY_CAMERA.far);
  camera.position.copy(PLAY_CAMERA.eye);
  camera.lookAt(...PLAY_CAMERA.look.toArray());
  /** 運鏡用的透視鏡頭；遊戲中一律用上面的平行鏡頭，按鈕格才對得準 */
  const film = new THREE.PerspectiveCamera();

  // ---------- 零件換成 mesh ----------
  const materials = new Map<string, THREE.MeshLambertMaterial>();
  const mat = (color: string) => {
    let m = materials.get(color);
    if (!m) materials.set(color, (m = new THREE.MeshLambertMaterial({ color, flatShading: true })));
    return m;
  };
  const geometry = (s: Shape): THREE.BufferGeometry => {
    if (s.k === "box") return new THREE.BoxGeometry(...s.size);
    if (s.k === "cylinder") return new THREE.CylinderGeometry(s.top, s.bottom, s.h, s.seg);
    if (s.k === "ico") return new THREE.IcosahedronGeometry(s.r, 0);
    if (s.k === "slab")
      return new THREE.ExtrudeGeometry(new THREE.Shape(s.points.map((p) => new THREE.Vector2(...p))), {
        depth: s.height, bevelEnabled: true, bevelThickness: SLAB_BEVEL.thickness, bevelSize: SLAB_BEVEL.size, bevelSegments: 1,
      }).rotateX(-Math.PI / 2);
    if (s.k === "tris") {
      const geo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(s.v, 3));
      geo.computeVertexNormals();
      return geo;
    }
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const corners = geo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < corners.count; i++) {
      v.fromBufferAttribute(corners, i);
      v.multiplyScalar(bump(v.x, v.y, v.z, s.salt));
      corners.setXYZ(i, v.x, v.y, v.z);
    }
    return geo.scale(...s.size);
  };
  const mesh = (part: Part, parent: THREE.Object3D) => {
    const o = new THREE.Mesh(geometry(part.shape), mat(part.color));
    o.position.set(...part.p);
    o.rotation.set(...part.r);
    o.scale.set(...part.s);
    o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  };
  const group = (parts: Part[] = []) => {
    const g = new THREE.Group();
    parts.forEach((part) => mesh(part, g));
    scene.add(g);
    return g;
  };
  const dispose = (o: THREE.Object3D) => {
    o.traverse((child) => child instanceof THREE.Mesh && child.geometry.dispose());
    o.removeFromParent();
  };
  const one = (shape: Shape, color: string): Part => ({ shape, color, p: [0, 0, 0], r: [0, 0, 0], s: [1, 1, 1] });

  // ---------- 地面：整片棋盤格，2×2 的貼圖一直重複，格線跟地圖格對齊 ----------
  const [light, dark] = [LOOK.ground.light, LOOK.ground.dark].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(255));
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

  // ---------- 導演說什麼東西出現、消失 ----------
  const plants = new Map<Body, THREE.Group>();
  const chips = new Map<object, THREE.Mesh>();
  const tools = new Map<Body, THREE.Group>();
  const props = new Map<Body, THREE.Group>();
  const rails: THREE.Group[] = [];
  let stations: THREE.Group[] = [];
  const director = createDirector(
    {
      clear() {
        plants.forEach(dispose);
        plants.clear();
        props.forEach(dispose);
        props.clear();
        rails.splice(0).forEach(dispose);
        stations.forEach(dispose);
        stations = [];
      },
      theme(t) {
        const rgb = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(255);
        const [light, dark] = [rgb(t.ground.light), rgb(t.ground.dark)];
        (checker.image.data as Uint8Array).set([...light, ...dark, ...dark, ...light]);
        (sky.image.data as Uint8Array).set(t.sky.flatMap(rgb));
        checker.needsUpdate = sky.needsUpdate = true;
        fog.color.set(t.sky[0]);
        renderer.setClearColor(t.sky[0]);
      },
      tool(t, parts) {
        const g = group(parts);
        g.traverse((o) => (o.castShadow = false));
        tools.set(t, g);
      },
      untool(t) {
        dispose(tools.get(t)!);
        tools.delete(t);
      },
      plant: (p, parts) => plants.set(p, group(parts)),
      unplant(p) {
        dispose(plants.get(p)!);
        plants.delete(p);
      },
      fixed(parts, position) {
        const g = group(parts);
        g.position.copy(position);
        stations.push(g);
      },
      prop(b, parts, cast) {
        const g = group(parts);
        g.traverse((o) => {
          o.castShadow = cast;
          if (b.fade && o instanceof THREE.Mesh) o.material = o.material.clone(); // 會變色的不能跟別人共用材質
        });
        props.set(b, g);
      },
      rail: (parts) => rails.push(group(parts)),
      trimRails: (n) => rails.splice(n).forEach(dispose),
      chip: (c) => chips.set(c, mesh(one({ k: "box", size: [c.size, c.size, c.size] }, c.color), scene)),
      unchip(c) {
        dispose(chips.get(c)!);
        chips.delete(c);
      },
    },
    { reducedMotion, now: () => performance.now() },
  );
  const train = trainModel().map(group);
  const puffs = director.puffs.map(() => mesh(one({ k: "ico", r: PUFF.r }, PUFF.color), scene));
  puffs.forEach((puff) => (puff.castShadow = false)); // 煙飄出畫面後地上才不會留一塊沒來由的影子

  const pose = (o: THREE.Object3D, b: Body) => {
    o.position.copy(b.position);
    o.quaternion.set(...b.quaternion);
    o.scale.setScalar(b.scale);
    o.visible = b.visible;
  };
  const show = (now: number) => {
    const shot = director.frame(now);
    plants.forEach((g, p) => pose(g, p));
    tools.forEach((g, t) => pose(g, t));
    props.forEach((g, b) => {
      pose(g, b);
      if (b.fade) g.children.forEach((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshLambertMaterial;
        m.userData.own ??= m.color.clone();
        m.color.copy(m.userData.own).lerp(new THREE.Color(b.fade!.to), b.fade!.k);
      });
    });
    train.forEach((o, i) => pose(o, director.train[i]));
    puffs.forEach((o, i) => pose(o, director.puffs[i]));
    for (const d of director.debris) {
      const o = chips.get(d)!;
      o.position.copy(d.position);
      o.rotation.x = d.turn;
    }
    const { center, reach } = director.sun;
    sun.target.position.copy(center);
    sun.position.copy(center).add(SUN.offset);
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach * SUN.tall, bottom: -reach * SUN.tall });
    sun.shadow.camera.updateProjectionMatrix();
    fill.intensity = director.fill.intensity;
    fill.position.copy(director.fill.position);
    fill.target.position.copy(director.fill.target);
    if (!shot) {
      fog.near = 1000;
      fog.far = 2000;
      Object.assign(camera, director.ortho);
      camera.updateProjectionMatrix();
      return renderer.render(scene, camera);
    }
    const { width, height, x, y } = director.window, { near, far, fogNear, fogFar } = lens(shot);
    film.position.copy(eyeOf(shot));
    film.lookAt(...shot.look.toArray());
    Object.assign(film, { fov: shot.fov, near, far });
    film.setViewOffset(width, height, x, y, size.width, size.height); // 連投影矩陣一起更新
    fog.near = fogNear;
    fog.far = fogFar;
    // 天空的淡色對齊地平線，遠處的霧才接得起來，不會有一條硬邊
    const horizon = film.getWorldDirection(new THREE.Vector3()).setY(0).normalize().multiplyScalar(1e4).add(film.position);
    sky.offset.y = 0.375 - (horizon.project(film).y + 1) / 2;
    renderer.render(scene, film);
  };

  let size = { width: 1, height: 1 };
  let frame = 0;
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    quality.frame(now);
    show(now);
  };
  frame = requestAnimationFrame(loop);

  return {
    sync: director.sync,
    resize: (width: number, height: number, play: { left: number; top: number; width: number }, insets: Insets) => {
      if (!width || !height || !play.width) return;
      director.resize({ width, height, play, insets });
      size = { width, height };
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
