// 各單元共用同一個模型網址。照實際的 folk 批次匯出，包含共用的腳，單抓一種就能畫。
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { esbuild } from "./esbuild.mjs";
import { realPlugin } from "./practice/alias.mjs";
import { packShapes } from "./practice/pack-shapes.mjs";

const dir = "components/home/islands/animals";
const result = await esbuild.build({
  stdin: { contents: `
    import { Group } from "three";
    import { folk } from "./components/home/islands/folk";
    import { proportions } from "./components/home/islands/animals/proportions";
    import { printOf } from "./lib/gl/three-lite/hash";
    const F = folk({ C: { mat: () => ({}) } }, new Group());
    export const kinds = Object.keys(proportions);
    for (const kind of kinds) F.animal(kind, [0, 0, 0], 0);
    export const parts = F.build({ compact: true }).sets.map(({ im, list }) => {
      const g = im.geometry;
      if (!g.index) g.computeVertexNormals();
      return { g, h: printOf(g), kinds: im.packs, list };
    });
  `, resolveDir: process.cwd() },
  bundle: true, format: "esm", platform: "neutral", mainFields: ["module", "main"], target: "es2022",
  write: false, tsconfig: "tsconfig.json", plugins: [realPlugin],
});
const { kinds, parts } = await import("data:text/javascript;base64," + Buffer.from(result.outputFiles[0].contents).toString("base64"));
const packs = {};
mkdirSync("public/launcher/animals", { recursive: true });
for (const kind of kinds) {
  const shapes = parts.filter((p) => p.kinds.includes(kind));
  const { packed, raw } = packShapes(shapes);
  const hash = createHash("md5").update(packed).digest("hex").slice(0, 10);
  const path = `/launcher/animals/${kind}.bin`;
  writeFileSync("public" + path, packed);
  packs[kind] = { url: path + "?v=" + hash, size: raw, prints: shapes.map((p) => p.h) };
  const triangles = shapes.reduce((sum, { g, list }) => sum + (g.index ?? g.attributes.position).count / 3 * list.filter((n) => n.actor.kind === kind).length, 0);
  console.log(`${kind} ${packed.length} bytes，${triangles} 三角形`);
}
mkdirSync(dir + "/generated", { recursive: true });
writeFileSync(dir + "/generated/packs.json", JSON.stringify(packs, null, 2) + "\n");
