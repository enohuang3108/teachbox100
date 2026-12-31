// 自己引擎（components/monopoly-lite/）的零件：島、佈景、熱氣球、中央空地直接用場景裡那份；
// 格子、房子、旅館、棋子、骰子一種匯出一個範本，顏色用 OWNER 佔位，worker 照遊戲狀態複製、換色。
// 只在開發模式由 scripts/launcher/export-unit.mjs 叫，正式版不會用到。
import * as THREE from "three";
import { loadAssets } from "./DiceScene";

const OWNER = "#123456";

export async function monopolyParts({ K, scene, sun, cam, blockGeo, house, pawnBody, town, balloon, plaza, live }) {
  // 範本不在場景裡；不急的放很遠，匯出時排在檔案後面
  const near = new THREE.Group(), far = new THREE.Group(); far.position.y = -9000;
  const block = K.mesh(blockGeo, K.m("#e6d3a8"), near); block.position.y = 0.72;
  const home = house(OWNER, false), hotel = house(OWNER, true); far.add(home, hotel);
  const pawn = pawnBody(OWNER, near); pawn.card.name = "card";
  // 骰子是另一座小舞台（DiceScene.tsx）：三種瓷面的顏色與粗糙度放 extra，worker 用自己的 shader 畫
  const [model] = await loadAssets(), die = new THREE.Group(), glaze = []; far.add(die);
  model.traverse((o) => {
    if (!o.isMesh) return;
    glaze.push({ color: o.material.color.toArray(), roughness: o.material.roughness });
    die.add(new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ color: o.material.color })));
  });
  near.updateMatrixWorld(true); far.updateMatrixWorld(true);
  return {
    scene, sun, cam,
    dyn: [
      { o: town, role: "town" }, { o: balloon, role: "balloon" }, { o: plaza, role: "plaza" },
      { o: block, role: "block" }, { o: pawn.g, role: "pawn" }, { o: home, role: "house", i: 0 }, { o: hotel, role: "house", i: 1 }, { o: die, role: "die" },
    ],
    get skip() { return live(); },
    mats: { owner: K.m(OWNER) },
    extra: () => ({ glaze }),
  };
}
