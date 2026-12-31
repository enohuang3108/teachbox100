// 教學單元的場景程式（components/practice/scene.js、components/<單元>/place.js）打包進 worker 時，把 three.js 與吃瀏覽器的東西換成自己引擎的替身。
// build-worker.mjs 打包 worker、export-practice.mjs 驗證兩邊算出來一樣，都用這一份。
import { resolve } from "node:path";

const root = process.cwd(), at = (p) => resolve(root, p);
const SWAP = [
  [/^three$|^three\/examples\/jsm\/(geometries\/RoundedBoxGeometry|utils\/BufferGeometryUtils)\.js$/, "lib/gl/three-lite/index.ts"],
  [/^@\/lib\/gl\/made$/, "lib/gl/three-lite/made.ts"],
  [/^@\/components\/cannon\/toon$/, "components/practice-lite/toon.ts"],
  [/^\.\/picture$/, "components/practice-lite/picture.ts"],
  [/^@\/lib\/canvas-font$/, "components/practice-lite/canvas-font.ts"],
  [/^\.\/products$|^@\/components\/shop\/products$/, "components/practice-lite/products.ts"],
];
/** 圖檔：場景程式只在大富翁用得到，這裡給空的 */
const image = { filter: /\.(webp|png)$/ };

export const litePlugin = {
  name: "practice-lite",
  setup(build) {
    // 頂點只在匯出時製作，避免把所有動物的造型程式放進首屏。
    build.onLoad({ filter: /components\/home\/islands\/animals\/shapes\.js$/ }, () => ({ contents: "export const animalPart = undefined, foot = undefined;" }));
    for (const [filter, path] of SWAP) build.onResolve({ filter }, ({ importer }) => (importer.includes("practice-lite/") && path.includes("practice-lite/") ? undefined : { path: at(path) }));
    build.onLoad(image, () => ({ contents: 'export default { src: "" };', loader: "js" }));
  },
};
/** 打包時真的把形狀做出來的那一側：three.js 照用，外面包一層記指紋（three-real.js） */
export const realPlugin = {
  name: "practice-real",
  setup(build) {
    const real = at("scripts/launcher/practice/three-real.js");
    build.onResolve({ filter: SWAP[0][0] }, ({ importer }) => (importer === real || importer.includes("node_modules") ? undefined : { path: real }));
    build.onResolve({ filter: SWAP[1][0] }, () => ({ path: at("scripts/launcher/practice/made-real.js") }));
    build.onResolve({ filter: /^@\/components\/cannon\/toon$/ }, ({ importer }) => (importer.endsWith("toon-real.js") ? undefined : { path: at("scripts/launcher/practice/toon-real.js") }));
    build.onResolve({ filter: SWAP[5][0] }, ({ importer }) => (importer.endsWith("products-real.js") ? undefined : { path: at("scripts/launcher/practice/products-real.js") }));
    build.onResolve({ filter: SWAP[4][0] }, () => ({ path: at("components/practice-lite/canvas-font.ts") }));
    build.onLoad(image, () => ({ contents: 'export default { src: "" };', loader: "js" }));
  },
};
