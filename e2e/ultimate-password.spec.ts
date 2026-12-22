import { expect, test, type Page } from "@playwright/test";
import { isLitePath } from "./open-setup";
import { withoutWebGL } from "./without-webgl";

// ULTIMATE_PASSWORD_PATH=/ultimate-password-lite：同一套測試跑自己引擎的版本（實驗）
const PATH = process.env.ULTIMATE_PASSWORD_PATH ?? "/ultimate-password";
const LITE = isLitePath(PATH);

/** 直接從「答對了，來猜密碼」開始：密碼 20、範圍 1–36 */
const seed = (page: Page) => page.addInitScript(() => {
  if (sessionStorage.getItem("ultimate-password-progress")) return;
  const question = { id: "e2e", type: "choice", text: "測試題目", options: ["正確", "錯誤"], answer: "正確", explanation: "", difficulty: "easy" };
  const range = { low: 1, high: 36 };
  localStorage.setItem("ultimate-password-game", JSON.stringify({ state: { bankId: null, cap: "hard", ordered: true, sound: false, ...range, minutes: 0 }, version: 2 }));
  sessionStorage.setItem("ultimate-password-progress", JSON.stringify({ state: { question, questionDeck: null, round: { secret: 20, range, bounds: range, endsAt: null }, answerAccepted: true, numberGuess: null, stones: [], answerNumber: null, timeUp: false }, version: 0 }));
});

const hole = (page: Page, n: number) => page.locator(`[data-hole="${n}"]`);

/** 確定畫的是 3D，不是退成平面按鈕：點洞才是在測引擎投影出來的位置 */
async function expect3D(page: Page) {
  if (LITE) await expect.poll(() => page.evaluate(() => (window as { __engines?: Record<string, { drawn: boolean }> }).__engines?.["ultimate-password"]?.drawn ?? false), { timeout: 20_000 }).toBe(true);
  // three.js 版沒有標記：洞的按鈕被引擎擺上位置（行內 transform）就是畫過了
  else await expect.poll(() => hole(page, 1).evaluate((el) => (el as HTMLElement).style.transform), { timeout: 20_000 }).not.toBe("");
  await expect(page.locator("[data-password-flat]")).toHaveCount(0);
}

/** 每個洞按鈕的中心與大小，等引擎擺上位置、鏡頭停下（隔 0.7 秒量到一樣） */
async function holes(page: Page) {
  const measure = () => page.locator("[data-hole]").evaluateAll((list) => list.map((el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, placed: (el as HTMLElement).style.transform !== "" }; }));
  let last = await measure();
  await expect.poll(async () => {
    await page.waitForTimeout(700);
    const now = await measure(), a = now.at(-1), b = last.at(-1);
    last = now;
    return a?.placed && b?.placed ? Math.abs(a.x - b.x) + Math.abs(a.y - b.y) : Infinity;
  }, { timeout: 30_000 }).toBeLessThan(0.5);
  return last;
}
const click = async (page: Page, at: { x: number; y: number }) => page.mouse.click(at.x, at.y);

test("終極密碼 3D：點洞選數、猜錯縮小範圍並拉近、猜中破解，再玩一局", async ({ page }) => {
  test.setTimeout(90_000);
  await seed(page);
  await page.goto(PATH, { waitUntil: "domcontentloaded" });
  await expect3D(page);

  // 36 個洞排成 6 × 6 的正方形，由左到右、由上到下
  const at = await holes(page);
  expect(at).toHaveLength(36);
  const step = at[1].x - at[0].x;
  expect(step).toBeGreaterThan(20);
  expect(at[35].x - at[0].x).toBeCloseTo(step * 5, 0);
  expect(at[35].y - at[0].y).toBeCloseTo(step * 5, 0);

  // 第一下選洞，再點同一個洞才放進去
  await click(page, at[9]);
  await expect(hole(page, 10)).toHaveAttribute("aria-pressed", "true");
  await click(page, at[9]);
  await expect(page.getByRole("status", { name: "沒猜中，密碼在 11 到 36 之間" })).toBeVisible();
  await expect(hole(page, 10)).toHaveAccessibleName("10 號洞，已經放了石頭");
  await expect(page.getByText("目前密碼範圍：11 到 36")).toBeVisible();

  // 重新整理：同一局、同樣的洞。直接換成「答對了」再猜中
  await page.evaluate(() => {
    const saved = JSON.parse(sessionStorage.getItem("ultimate-password-progress")!);
    saved.state.answerAccepted = true;
    sessionStorage.setItem("ultimate-password-progress", JSON.stringify(saved));
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect3D(page);
  await expect(hole(page, 10)).toHaveAccessibleName("10 號洞，已經放了石頭");
  const closer = await holes(page);
  expect(closer[1].x - closer[0].x).toBeGreaterThan(step);
  await click(page, closer[19]);
  await expect(page.getByRole("button", { name: "放進 20 號洞", exact: true })).toBeVisible();
  await click(page, closer[19]);
  await expect(page.getByText("破解成功！", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "再玩一局" }).click();
  await expect(page.getByText("目前密碼範圍：1 到 36")).toBeVisible();
  expect(await holes(page)).toHaveLength(36);
});

test("終極密碼 3D：換成 1–324 再開始，每個洞都有自己的按鈕", async ({ page }) => {
  test.setTimeout(90_000);
  // 每次都抽同一題：題目框一樣高，鏡頭才會停在同一個地方
  await page.addInitScript(() => { Math.random = () => 0.11; });
  await page.goto(PATH, { waitUntil: "domcontentloaded" });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "遊戲設定", exact: true }).click();
  await dialog.locator("#password-size-324").click();
  await dialog.getByRole("button", { name: "開始遊戲" }).click();
  await expect3D(page);
  const at = await holes(page);
  expect(at).toHaveLength(324);
  const step = at[1].x - at[0].x;
  expect(step).toBeGreaterThan(8);
  expect(at[323].x - at[0].x).toBeCloseTo(step * 17, 0);
  // 離開再進來：洞還是擺得到位置上
  await page.getByRole("button", { name: "離開", exact: true }).click();
  await page.getByRole("dialog", { name: "要離開這一局嗎？" }).getByRole("button", { name: /離開/ }).last().click();
  await page.getByRole("dialog").getByRole("button", { name: "開始遊戲" }).click();
  const again = await holes(page);
  expect(again[323].x).toBeCloseTo(at[323].x, 0);
});

test("終極密碼畫不出 3D：改用一格格數字鈕，照樣能破解", async ({ page }) => {
  // 自己的引擎是舊瀏覽器沒有 OffscreenCanvas；three.js 版是沒有 WebGL
  if (LITE) await page.addInitScript(() => { delete (HTMLCanvasElement.prototype as Partial<HTMLCanvasElement>).transferControlToOffscreen; });
  else await withoutWebGL(page);
  await seed(page);
  await page.goto(PATH, { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-password-flat]")).toBeVisible({ timeout: 20_000 }); // three.js 版要先下載完引擎才知道畫不出來
  await hole(page, 20).click();
  await page.getByRole("button", { name: "放進 20 號洞", exact: true }).click();
  await expect(page.getByText("破解成功！", { exact: true })).toBeVisible();
});
