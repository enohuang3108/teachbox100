import { expect, test } from "@playwright/test";
import { topics } from "../lib/topics";
import { withoutScene } from "./without-webgl";

test("主題頁的內容在伺服器的 HTML 裡、進 sitemap，首頁教具格子下面連得到", async ({ page, request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  await withoutScene(page);
  await page.goto("/");
  for (const topic of Object.values(topics)) {
    await expect(page.getByRole("link", { name: topic.name, exact: true })).toHaveAttribute("href", topic.path);
    expect(sitemap).toContain(`${topic.path}</loc>`);
    const html = await (await request.get(topic.path)).text();
    for (const text of [topic.heading, topic.picks[0].when, topic.tools[0].fit, topic.faq[0].a]) expect(html).toContain(text);
  }
});

test("從情況點進教具；手機不會左右捲", async ({ page }) => {
  await withoutScene(page);
  await page.setViewportSize({ width: 360, height: 740 });
  for (const { path } of Object.values(topics)) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  await page.getByRole("link", { name: /教室太吵/ }).click();
  await expect(page).toHaveURL(/\/noise$/);
});

test("不存在的主題是 404", async ({ request }) => {
  expect((await request.get("/topics/nope")).status()).toBe(404);
});
