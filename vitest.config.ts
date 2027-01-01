import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  // tsconfig 的 jsx 是 preserve（Next 自己轉），單元測試渲染元件要在這裡轉
  esbuild: { jsx: "automatic" },
  test: {
    environment: "node",
    // 它 import "next/link" 沒寫副檔名，Node 直接載會找不到；交給 vite 解析
    server: { deps: { inline: ["next-view-transitions"] } },
    include: ["lib/**/*.test.ts", "app/**/*.test.ts"],
    coverage: { provider: "v8", include: ["lib/monopoly/**"] },
  },
});
