// esbuild 沒有直接列在依賴裡，借 vitest 底下那份
import { createRequire } from "node:module";
import { dirname } from "node:path";

const require = createRequire(import.meta.url);
const vite = dirname(require.resolve("vite/package.json", { paths: [dirname(require.resolve("vitest/package.json"))] }));
export const esbuild = createRequire(`${vite}/`)("esbuild");
