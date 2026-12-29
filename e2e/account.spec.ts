import { expect, test, type Page } from "@playwright/test";
import { openSetup } from "./open-setup";
import { withoutScene } from "./without-webgl";

// 同步規則由單元測試保護；這裡用假的帳號伺服器，只驗畫面接得起來
type Item = { kind: string; id: string; updatedAt: number; data: unknown };
const roster = (id: string, title: string): Item => ({ kind: "roster", id, updatedAt: 1, data: { id, title, names: ["王小明"], updatedAt: 1 } });

async function fakeCloud(page: Page, items: Item[]) {
  const cloud = { sent: [] as Item[], status: 200 };
  await page.route("**/api/library", async (route) => {
    if (cloud.status !== 200) return route.fulfill({ status: cloud.status, json: {} });
    const { cursor, changes } = route.request().postDataJSON() as { cursor: number; changes: Item[] };
    cloud.sent.push(...changes);
    await route.fulfill({ json: { user: { id: "u1", email: "teacher@example.com", name: "王老師", image: null }, items: cursor ? [] : items, cursor: 1, more: false, rejected: [] } });
  });
  await page.route("**/api/library/sharing", (route) => route.fulfill({ json: { author: "", byDefault: true, player: "", mine: {}, banks: {} } }));
  await page.route("**/api/auth/sign-out", (route) => route.fulfill({ json: { success: true } }));
  return cloud;
}
const addRoster = async (page: Page, title: string) => {
  await page.getByRole("button", { name: "新增班級" }).click();
  const editor = page.getByRole("dialog", { name: "新增班級" });
  await editor.getByLabel("班級名稱").fill(title);
  await editor.getByLabel(/^學生，一行一個/).fill("陳小華");
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
};
// 打包版的 service worker 會接手請求，page.route 攔不到
test.use({ serviceWorkers: "block" });

test("按登入去 Google；連不上時說明，按鈕還能再按", async ({ page }) => {
  let down = true;
  await page.route("**/api/auth/sign-in/social", (route) => (down ? route.fulfill({ status: 503, json: {} }) : route.fulfill({ json: { url: "https://accounts.google.com/fake", redirect: true } })));
  await page.route("https://accounts.google.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<h1>Google</h1>" }));
  await page.goto("/my/rosters");
  const button = page.getByRole("button", { name: "登入 Google 同步教材" });
  await button.click();
  await expect(page.getByText("現在連不上登入服務")).toBeVisible();
  down = false;
  await button.click();
  await expect(page.getByRole("heading", { name: "Google" })).toBeVisible();
});

test("登入回來先問要不要加；不加的登出後放回來，帳號的清掉", async ({ page }) => {
  const cloud = await fakeCloud(page, [roster("r1", "三年二班")]);
  await page.goto("/my/rosters");
  await addRoster(page, "別人的班");
  await page.goto("/my/rosters?signed-in=1");
  const ask = page.getByRole("dialog", { name: "把這台的教材加進帳號嗎？" });
  await expect(ask).toContainText("1 班名單");
  expect(cloud.sent).toEqual([]);
  await ask.getByRole("button", { name: "不要加" }).click();
  await expect(page.getByRole("button", { name: "編輯三年二班" })).toBeVisible();
  await expect(page.getByRole("button", { name: "編輯別人的班" })).toHaveCount(0);
  // 信箱、登出在右上角的頭像裡，不在左欄
  await expect(page.getByText("teacher@example.com")).toHaveCount(0);
  await expect(page).toHaveURL(/\/my\/rosters$/);

  await page.getByRole("button", { name: "帳號：teacher@example.com" }).click();
  await page.getByRole("menuitem", { name: "登出" }).click();
  await page.getByRole("dialog", { name: "要登出嗎？" }).getByRole("button", { name: "登出" }).click();
  await expect(page).toHaveURL(/\/my\/lessons$/);
  await page.goto("/my/rosters");
  await expect(page.getByRole("button", { name: "編輯別人的班" })).toBeVisible();
  await expect(page.getByRole("button", { name: "編輯三年二班" })).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain("王小明");
});

test("加進帳號後改完自動存；連不上時說還沒同步，可以再試", async ({ page }) => {
  const cloud = await fakeCloud(page, []);
  await page.goto("/my/rosters");
  await addRoster(page, "三年二班");
  await page.goto("/my/rosters?signed-in=1");
  await page.getByRole("button", { name: "加進我的帳號" }).click();
  await expect(page.getByText("已同步到帳號")).toBeVisible();
  expect(cloud.sent).toHaveLength(1);
  cloud.status = 503;
  await addRoster(page, "社團");
  await expect(page.getByText("還沒同步到帳號")).toBeVisible();
  cloud.status = 200;
  await page.getByRole("button", { name: "再試一次" }).click();
  await expect(page.getByText("已同步到帳號")).toBeVisible();
  expect(cloud.sent.map((c) => (c.data as { title: string }).title)).toEqual(["三年二班", "社團"]);
});

test("首頁與單元頁的頭像都能登入；從首頁登入回來照樣問", async ({ page }) => {
  const cloud = await fakeCloud(page, []);
  await withoutScene(page);
  await page.route("**/api/auth/sign-in/social", (route) => route.fulfill({ json: { url: `/?signed-in=1` } }));
  await page.goto("/my/rosters");
  await addRoster(page, "三年二班");
  await openSetup(page, "/quiz/territory");
  await page.getByRole("button", { name: "登入", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "登入 Google 同步教材" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto("/");
  await page.getByRole("button", { name: "登入", exact: true }).click();
  await page.getByRole("menuitem", { name: "登入 Google 同步教材" }).click();
  await page.getByRole("button", { name: "加進我的帳號" }).click();
  await expect.poll(() => cloud.sent.length).toBe(1);
  await expect(page.getByRole("button", { name: "帳號：teacher@example.com" })).toBeVisible();
});

test("沒登出就換人登入：舊分頁的改動不會送進新帳號，填過的名字清掉", async ({ page }) => {
  const seen: { userId: string | null; changes: Item[] }[] = [];
  await page.route("**/api/library", async (route) => {
    const body = route.request().postDataJSON() as { userId: string | null; changes: Item[] };
    seen.push(body);
    // 伺服器認得的是乙老師
    if (body.userId !== null && body.userId !== "u2") return route.fulfill({ status: 409, json: {} });
    await route.fulfill({ json: { user: { id: "u2", email: "b@example.com", name: "乙老師", image: null }, items: [], cursor: 1, more: false, rejected: [] } });
  });
  await page.goto("/privacy");
  await page.evaluate(() => {
    const save = (key: string, state: unknown) => localStorage.setItem(key, JSON.stringify({ state, version: 0 }));
    save("library-sync", { user: { id: "u1", email: "a@example.com", name: "甲老師", image: null }, cursor: 1, known: {}, removed: {} });
    save("class-rosters", { rosters: [{ id: "r1", title: "甲的班", names: ["王小明"], updatedAt: 1 }] });
    save("wheel-spinner", { text: "王小明" });
    localStorage.setItem("buzz-name", "王小明");
  });
  await page.goto("/my/rosters");
  await expect(page.getByRole("button", { name: "帳號：b@example.com" })).toBeVisible();
  await expect(page.getByRole("button", { name: "編輯甲的班" })).toHaveCount(0);
  expect(seen.filter((r) => r.userId !== "u1").flatMap((r) => r.changes)).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain("王小明");
});
