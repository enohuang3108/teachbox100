import { expect, test, type Page } from "@playwright/test";

// 3D 停住時 Sentry 收得到，而且不帶名單。Sentry 只在 production build 啟用：E2E_SERVER_MODE=production
const collect = async (page: Page) => {
  const bodies: string[] = [];
  await page.route(/sentry\.invalid\//, (route) => {
    bodies.push(route.request().postData() ?? "");
    return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });
  return (phase: string) => bodies.filter((b) => b.includes(`"3D engine ${phase}"`));
};
type Engines = Window & { __engines: Record<string, { worker: Worker; drawn: boolean }> };
const drawn = (page: Page) => expect.poll(() => page.evaluate(() => (window as unknown as Engines).__engines?.draw?.drawn ?? false), { timeout: 20_000 }).toBe(true);

test("預熱過轉盤再進扭蛋機，3D 停住會回報一次，不帶名單", async ({ page }) => {
  test.setTimeout(60_000);
  const sent = await collect(page);
  // 收到 freeze 就不再給 worker 下一格：跟真的停住一樣，程式還在、畫面不動
  await page.addInitScript(() => {
    const Original = window.Blob;
    window.Blob = class extends Original {
      constructor(parts?: BlobPart[], options?: BlobPropertyBag) {
        super(options?.type === "text/javascript" ? [`addEventListener("message",(e)=>{if(e.data.type==="freeze")self.requestAnimationFrame=()=>0});`, ...(parts ?? [])] : parts, options);
      }
    };
  });
  await page.goto("/");
  await page.locator('a[href="/draw/wheel"]').first().dispatchEvent("pointerover");
  await page.locator('a[href="/draw/gacha"]').first().dispatchEvent("click");
  await page.waitForURL("**/draw/gacha");
  await drawn(page);
  await page.getByRole("dialog").getByRole("textbox").fill("敏感學生\n另一位");
  // 打開分享連結後會清掉 #，Sentry 的換頁紀錄卻留著原網址
  await page.evaluate(() => { history.pushState(null, "", "/draw/gacha#shared-names"); history.replaceState(null, "", "/draw/gacha"); });
  await page.waitForTimeout(7000);
  expect(sent("frozen")).toHaveLength(0);

  await page.evaluate(() => (window as unknown as Engines).__engines.draw.worker.postMessage({ type: "freeze" }));
  await expect.poll(() => sent("frozen").length, { timeout: 15_000 }).toBe(1);
  const [event] = sent("frozen");
  expect(event).toContain('"warmedFor":"/draw/wheel"');
  expect(event).toContain('"unit":"draw"');
  expect(event).toContain('"category":"navigation"');
  expect(event).not.toContain("shared-names");
  expect(event).not.toContain("敏感學生");
  await page.waitForTimeout(7000);
  expect(sent("frozen")).toHaveLength(1);
});

test("進 3D 頁沒多久就重新整理會留下線索；直接打開不會", async ({ page }) => {
  const sent = await collect(page);
  await page.goto("/draw/gacha");
  await drawn(page);
  await page.waitForTimeout(1500);
  expect(sent("quick-reload")).toHaveLength(0);
  await page.reload();
  await expect.poll(() => sent("quick-reload").length, { timeout: 15_000 }).toBe(1);
  expect(sent("quick-reload")[0]).toContain('"path":"/draw/gacha"');
});
