// 封面攝影棚：每個單元一件主角道具（props.js），同一個角度、同一套光、同一條地平線，拍成去背的 4:3。
// 由 shoot.mjs 打包後在瀏覽器裡跑。
import * as THREE from "three";
import { createToon } from "@/components/cannon/toon";
import { kit, reseed } from "@/components/home/islands/models";
import { pictures } from "@/components/practice/picture";
import { COVERS } from "./props";

const DEG = Math.PI / 180, SHADE = [0.7, 0.77, 0.75];

/** 鏡頭方位跟三色平塗的左右分界對齊：正面是亮面、右側是暗面 */
const AZ = 23, EL = 24;
const SUN = new THREE.Vector3(-0.36, 1.25, 0.5).normalize();

/** 所有看得到的頂點投影到畫面上的框（−1..1）；far 是影子的右緣，它往右後方倒 */
function frameOf(root, cam) {
  const p = new THREE.Vector3(), q = new THREE.Vector3(), one = new THREE.Matrix4(), f = { l: 9, r: -9, b: 9, t: -9, far: -9 };
  cam.updateMatrixWorld(); root.updateMatrixWorld(true);
  const measure = (o, matrix) => {
    const count = o.geometry.attributes.position.count, step = Math.max(1, Math.floor(count / 4000));
    for (let i = 0; i < count; i += step) {
      // 會變形的（撕開的封條）量變形後的位置
      o.getVertexPosition(i, p).applyMatrix4(matrix); q.copy(p).addScaledVector(SUN, -p.y / SUN.y).project(cam); p.project(cam);
      f.l = Math.min(f.l, p.x); f.r = Math.max(f.r, p.x); f.far = Math.max(f.far, q.x); f.b = Math.min(f.b, p.y, q.y + 0.04); f.t = Math.max(f.t, p.y);
    }
  };
  root.traverseVisible((o) => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    if (!o.isInstancedMesh) { measure(o, o.matrixWorld); return; }
    for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, one); measure(o, one.premultiply(o.matrixWorld)); }
  });
  return f;
}

/** 拍一張，回傳 webp 的 data URL */
async function shoot(key, { width = 640, height = 480, fill = [0.9, 0.9], floor = 0.07 } = {}) {
  for (const family of ["TeachBox Unit", "TeachBox Unit Text"]) await document.fonts.load(`900 60px "${family}"`, "0123456789:元售價總金額賞機會");
  reseed();
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(width * 2, height * 2, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, width / height, 1, 900);
  const toon = createToon({ shade: SHADE }); toon.sideRight.value.set(0.92, 0, -0.39);
  const K = kit(toon), g = new THREE.Group(); scene.add(g);
  const ready = await COVERS[key]({ K, P: K, g, scene, redraw() {}, picture: pictures(SHADE) });
  g.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(g), mid = size.getCenter(new THREE.Vector3()), reach = size.getSize(new THREE.Vector3()).length();
  const sun = new THREE.DirectionalLight("#fff", 1); sun.position.copy(SUN).multiplyScalar(reach * 2).add(mid); sun.target.position.copy(mid); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = reach * 0.0016; sun.shadow.radius = 2;
  Object.assign(sun.shadow.camera, { left: -reach * 0.7, right: reach * 0.7, top: reach * 0.7, bottom: -reach * 0.7, near: 0.1, far: reach * 4 });
  // 地面只收影子，底色是透明的
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(reach * 8, reach * 8).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ color: "#1d2742", opacity: 0.17 })); ground.receiveShadow = true; scene.add(ground);
  const dir = new THREE.Vector3(Math.cos(EL * DEG) * Math.sin(AZ * DEG), Math.sin(EL * DEG), Math.cos(EL * DEG) * Math.cos(AZ * DEG));
  let d = reach * 3; const look = mid.clone(), side = new THREE.Vector3(Math.cos(AZ * DEG), 0, -Math.sin(AZ * DEG)), up = new THREE.Vector3().crossVectors(dir, side);
  // 主角填滿畫面：腳貼著同一條線
  for (let i = 0; i < 16; i++) {
    cam.position.copy(dir).multiplyScalar(d).add(look); cam.lookAt(look);
    const f = frameOf(g, cam), half = Math.tan(10 * DEG) * d, wantB = -1 + floor * 2;
    // 道具置中；影子伸太遠才整個往左讓
    const shift = Math.max((f.l + f.r) / 2, f.far - 0.97);
    look.addScaledVector(side, shift * half * cam.aspect).addScaledVector(up, (f.b - wantB) * half);
    d *= Math.max((f.r - f.l) / 2 / fill[0], (f.far - f.l) / 2 / 0.95, (f.t - f.b) / 2 / fill[1]);
  }
  cam.position.copy(dir).multiplyScalar(d).add(look); cam.lookAt(look); cam.updateMatrixWorld(); ready?.(cam);
  // 照片（錢）是非同步載入的
  await new Promise((r) => setTimeout(r, 700));
  renderer.render(scene, cam);
  const out = Object.assign(document.createElement("canvas"), { width, height }), c = out.getContext("2d");
  c.imageSmoothingQuality = "high"; c.drawImage(renderer.domElement, 0, 0, width, height);
  renderer.dispose();
  return out.toDataURL("image/webp", 0.82);
}

window.covers = { keys: Object.keys(COVERS), shoot };
