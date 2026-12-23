import { expect, test } from "@playwright/test";
import liteUnits from "../lib/gl/lite-units.json" with { type: "json" };

// 換了正式網址的單元（three 搬到開發專用的 /three/…）：3D 真的由自己的引擎畫，而且整頁沒有下載 three.js
for (const [name, unit] of Object.entries(liteUnits)) {
  if ("three" in unit && !unit.three.startsWith("/three/")) continue; // 從零寫的單元沒有 three.js 版
  for (const path of [unit.path, ...("also" in unit ? unit.also : [])]) test(`${path} 用自己的引擎，不下載 three.js`, async ({ page, request }) => {
    // 收頁面的那一小段要排在引擎程式前面（lib/gl/InlineBoot.tsx）：少了它，直接開網址時 3D 有一半的機會晚 0.1 秒
    const html = await (await request.get(path)).text();
    const hold = html.indexOf(`<script id="${name}-hold"`);
    expect(hold).toBeGreaterThan(0);
    expect(hold).toBeLessThan(html.indexOf(`id="${name}-worker-src"`));
    // 打包時共用的元件被記在首頁那包底下，每一頁都會先下載首頁的程式（components/atoms/PageTransitions.tsx）
    if (path !== "/") expect(html).not.toMatch(/<script src="[^"]*\/app\/page-/);

    const scripts: Promise<string>[] = [];
    page.on("response", (r) => { if (r.request().resourceType() === "script" && r.ok()) scripts.push(r.text().catch(() => "")); });
    await page.goto(path);
    await expect.poll(() => page.evaluate((key) => (window as { __engines?: Record<string, { drawn: boolean }> }).__engines?.[key]?.drawn ?? false, name), { timeout: 20_000 }).toBe(true);
    await page.waitForLoadState("networkidle");
    const bodies = await Promise.all(scripts);
    expect(bodies.length).toBeGreaterThan(3);
    expect(bodies.filter((b) => b.includes("WebGLRenderer")).length).toBe(0);
  });
}
