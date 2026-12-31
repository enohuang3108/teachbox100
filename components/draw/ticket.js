// 一番賞的票券模型：上色、燈光、撕開的變形與獎項文字。
// 攤子上的籤是同一個模型拍成的貼圖（scripts/ichiban-tickets.mjs），改了這裡的顏色或燈光要重拍。
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BRAND } from "@/lib/design-tokens";
import { CANVAS_FAMILY, loadCanvasFont } from "@/lib/canvas-font";
import { peelWeights } from "@/lib/ichiban/tear";
import { paintPrize, PRIZE } from "./faces";

/** 四套票色輪流用：框是品牌色，票面是同色系的淺色 */
export const COLORWAYS = [[BRAND.blue, "#d7e6f1"], [BRAND.red, "#f7dccf"], [BRAND.green, "#dfe8d2"], [BRAND.yellow, "#fdf1cf"]];
const PEEL = 20;
/** 第幾套票色的三塊各塗什麼，照模型裡材質名字的開頭找；其他材質用模型自己的顏色 */
export function ticketTints(slot) {
  const [frame, face] = COLORWAYS[slot % COLORWAYS.length], Yellow = new THREE.Color(face), { h, s, l } = Yellow.getHSL({ h: 0, s: 0, l: 0 });
  return { Blue: new THREE.Color(frame), Yellow: Yellow.setHSL(h, s * 0.5, l), Paper: new THREE.Color(BRAND.paper) };
}

export const parseTicket = (buffer) => new GLTFLoader().parseAsync(buffer, "").then((g) => g.scene);

/** 一張可以撕的票：中心在原點，票面朝 +z */
export function buildTicket(source, color) {
  const model = source.clone(true), root = new THREE.Group(), tints = Object.entries(ticketTints(color)), strips = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone(); o.material.emissive.set(0); o.material.toneMapped = false;
    for (const [name, tint] of tints) if (o.material.name.startsWith(name)) o.material.color.copy(tint);
    if (o.morphTargetInfluences?.length === PEEL) { o.morphTargetInfluences = o.morphTargetInfluences.map(() => 0); strips.push(o); }
  });
  model.position.y = -0.05;
  root.rotation.x = Math.PI / 2; root.add(model);
  const group = new THREE.Group(), reveal = { value: 0 }; group.add(root);
  return {
    group,
    /** 封條撕開幾成 */
    peel(k) {
      reveal.value = k;
      for (const s of strips) { s.visible = k < 0.985; peelWeights(k, s.morphTargetInfluences); }
    },
    /** 獎項夾在底紙與封條之間，掀到哪裡才露到哪裡 */
    write(prize, ready) {
      const label = prizeLabel(prize, reveal, ready); label.position.set(-model.position.x, -model.position.y + 0.072, -model.position.z); model.add(label);
    },
    dispose() { group.removeFromParent(); group.traverse((o) => { if (o.isMesh) { o.material.map?.dispose(); o.material.dispose(); if (o.name === "label") o.geometry.dispose(); } }); },
  };
}

function prizeLabel(prize, reveal, ready) {
  const canvas = document.createElement("canvas"); [canvas.width, canvas.height] = PRIZE;
  const c = canvas.getContext("2d"), map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const draw = () => { paintPrize(c, prize, CANVAS_FAMILY); map.needsUpdate = true; ready(); };
  draw(); loadCanvasFont("900 92px", prize.rank + prize.name).then(draw, () => {});
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false });
  material.onBeforeCompile = (s) => {
    s.uniforms.uReveal = reveal;
    s.fragmentShader = s.fragmentShader.replace("#include <map_pars_fragment>", "#include <map_pars_fragment>\nuniform float uReveal;").replace("#include <map_fragment>", "if (vMapUv.x > uReveal) discard;\n#include <map_fragment>");
  };
  const label = new THREE.Mesh(new THREE.PlaneGeometry(5.25, 1.58), material); label.name = "label"; label.rotation.x = -Math.PI / 2; label.renderOrder = 2; return label;
}

/** 票券用的燈，跟著鏡頭轉；島上其他東西是三色平塗，不受影響 */
export function ticketLights() {
  const rig = new THREE.Group(), sky = new THREE.HemisphereLight("#fff8ea", "#8a8f98", 1.7), key = new THREE.DirectionalLight("#ffffff", 1.5);
  sky.position.set(0, 0, 1); key.position.set(-3, -8, 5); rig.add(sky, key, key.target); return rig;
}
