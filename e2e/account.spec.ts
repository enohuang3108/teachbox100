import { expect, test, type Page } from "@playwright/test";
import { openSetup } from "./open-setup";
import { withoutScene } from "./without-webgl";

// 同步規則由單元測試保護；這裡用假的帳號伺服器，只驗畫面接得起來
type Item = { kind: string; id: string; updatedAt: number; data: unknown };
const roster = (id: string, title: string): Item => ({ kind: "roster", id, updatedAt: 1, data: { id, title, names: ["王小明"], updatedAt: 1 } });

async function fakeCloud(page: Page, items: Item[]) {
  const cloud = { sent: [] as Item[], shared: [] as object[], status: 200 };
  await page.route("**/api/library", async (route) => {
    if (cloud.status !== 200) return route.fulfill({ status: cloud.status, json: {} });
    const { cursor, changes } = route.request().postDataJSON() as { cursor: number; changes: Item[] };
    cloud.sent.push(...changes);
    await route.fulfill({ json: { user: { id: "u1", email: "teacher@example.com", name: "王老師", image: null }, items: cursor ? [] : items, cursor: 1, more: false, rejected: [] } });
  });
  await page.route("**/api/library/sharing", (route) => {
    cloud.shared.push(route.request().postDataJSON() as object);
    return route.fulfill({ json: { author: "", player: "", mine: {}, banks: {} } });
  });
  await page.route("**/api/auth/sign-out", (route) => route.fulfill({ json: { success: true } }));
  return cloud;
}
const addRoster = async (page: Page, title: string) => {
  await page.getByRole("button", { name: "新增名單" }).click();
  const editor = page.getByRole("dialog", { name: "新增名單" });
  await editor.getByLabel("名單名稱").fill(title);
  await editor.getByLabel(/^內容，一行一個/).fill("陳小華");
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
  const ask = page.getByRole("dialog", { name: "要把這台裝置的教材加入帳號嗎？" });
  await expect(ask).toContainText("1 份名單");
  expect(cloud.sent).toEqual([]);
  await ask.getByRole("button", { name: "不加入" }).click();
  await expect(page.getByRole("button", { name: "編輯三年二班" })).toBeVisible();
  await expect(page.getByRole("button", { name: "編輯別人的班" })).toHaveCount(0);
  await expect(page.getByText("名單數量")).toBeVisible();
  await expect(page.getByRole("main").getByText("teacher@example.com", { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/my\/rosters$/);

  await page.getByRole("button", { name: "帳號：teacher@example.com" }).click();
  await expect(page.getByRole("menu").getByText("teacher@example.com", { exact: true })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "刪除帳號" })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "登出" }).click();
  await page.getByRole("dialog", { name: "要登出嗎？" }).getByRole("button", { name: "登出" }).click();
  await expect(page).toHaveURL(/\/my\/lessons$/);
  await page.goto("/my/rosters");
  await expect(page.getByRole("button", { name: "編輯別人的班" })).toBeVisible();
  await expect(page.getByRole("button", { name: "編輯三年二班" })).toHaveCount(0);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain("王小明");
});

test("刪除帳號只在設定頁，沒登入看不到；要自己打字才按得下去", async ({ page }) => {
  await fakeCloud(page, []);
  let deleted = 0;
  await page.goto("/my/settings");
  await page.getByRole("tab", { name: "帳號" }).click();
  const open = page.getByRole("main").getByRole("button", { name: "刪除帳號", exact: true });
  await expect(page.getByRole("button", { name: "登入 Google 同步教材" })).toBeVisible();
  await expect(open).toHaveCount(0);
  await page.goto("/my/settings?signed-in=1");
  await page.getByRole("tab", { name: "帳號" }).click();
  await expect(page.getByRole("main").getByText("teacher@example.com")).toBeVisible();
  await page.route("**/api/library", (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    expect(route.request().postDataJSON()).toEqual({ userId: "u1" });
    deleted++;
    return route.fulfill({ json: {} });
  });
  await open.click();
  const ask = page.getByRole("dialog", { name: "要刪除帳號嗎？" });
  await expect(ask).toContainText("teacher@example.com");
  const confirm = ask.getByRole("button", { name: "刪除帳號" });
  await expect(confirm).toBeDisabled();
  await ask.getByRole("textbox").fill("刪除");
  await expect(confirm).toBeDisabled();
  // 取消再打開要重打
  await ask.getByRole("textbox").fill("刪除帳號");
  await expect(confirm).toBeEnabled();
  await ask.getByRole("button", { name: "取消" }).click();
  await open.click();
  await expect(confirm).toBeDisabled();
  expect(deleted).toBe(0);
  await ask.getByRole("textbox").fill("刪除帳號");
  await confirm.click();
  await expect.poll(() => deleted).toBe(1);
});

test("加進帳號後改完自動存；連不上時說還沒同步，可以再試", async ({ page }) => {
  const cloud = await fakeCloud(page, []);
  await page.goto("/my/rosters");
  await addRoster(page, "三年二班");
  await page.goto("/my/rosters?signed-in=1");
  await page.getByRole("button", { name: "加入我的帳號" }).click();
  await expect(page.getByText("已同步帳號")).toBeVisible();
  expect(cloud.sent).toHaveLength(1);
  cloud.status = 503;
  await addRoster(page, "社團");
  await expect(page.getByText("還沒同步", { exact: true })).toBeVisible();
  cloud.status = 200;
  await page.getByRole("button", { name: "再試一次" }).click();
  await expect(page.getByText("已同步帳號")).toBeVisible();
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
  await page.getByRole("button", { name: "加入我的帳號" }).click();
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
  // 甲還有沒同步的改動：先問，不能直接清掉
  const ask = page.getByRole("dialog", { name: "還有改動沒存進原本的帳號" });
  await expect(ask).toContainText("a@example.com 的教材，有 1 個改動還沒同步。換成 b@example.com");
  await page.keyboard.press("Escape");
  await expect(ask).toHaveCount(0);
  await expect(page.getByRole("button", { name: "編輯甲的班" })).toBeVisible();
  await page.reload();
  await ask.getByRole("button", { name: "清掉並換帳號" }).click();
  await expect(page.getByRole("button", { name: "帳號：b@example.com" })).toBeVisible();
  await expect(page.getByRole("button", { name: "編輯甲的班" })).toHaveCount(0);
  expect(seen.filter((r) => r.userId !== "u1").flatMap((r) => r.changes)).toEqual([]);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain("王小明");
});

test("頭像在最右邊；在設定裡換主題會存進帳號，換一台登入就是那一套", async ({ page }) => {
  await withoutScene(page);
  let theme: string | null = "canyon";
  await page.route("**/api/library", async (route) => {
    theme = (route.request().postDataJSON() as { theme?: string }).theme ?? theme;
    await route.fulfill({ json: { user: { id: "u1", email: "teacher@example.com", name: "王老師", image: null }, items: [], cursor: 1, more: false, rejected: [], theme } });
  });
  await page.addInitScript(() => localStorage.getItem("home-theme") ?? localStorage.setItem("home-theme", "spring"));
  await page.goto("/my/lessons?signed-in=1");
  const avatar = page.getByRole("button", { name: "帳號：teacher@example.com" });
  const right = async (name: string) => (await page.getByRole("button", { name }).boundingBox())!.x;
  await expect(avatar).toBeVisible();
  expect((await avatar.boundingBox())!.x).toBeGreaterThan(await right("使用回饋"));
  await avatar.click();
  await page.getByRole("menuitem", { name: "設定" }).click();
  // 剛登入以帳號記得的為準
  await expect(page.getByRole("radio", { name: "峽谷" })).toBeChecked();
  await page.getByRole("radio", { name: "午夜" }).click();
  await expect(page.getByRole("radio", { name: "午夜" })).toBeChecked();
  await expect.poll(() => theme, { timeout: 8_000 }).toBe("night");
});

test("單元頁的頂列也有我的教材、使用分享連結、使用回饋", async ({ page }) => {
  await openSetup(page, "/memory");
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "我的教材" })).toBeVisible();
  await expect(header.getByRole("button", { name: "使用回饋" })).toBeVisible();
  await header.getByRole("button", { name: "使用分享連結" }).click();
  await expect(page.getByRole("textbox", { name: "分享代碼" })).toBeVisible();
});

test("名單超過 10 份：標出只在這台的，左欄說怎麼補上；刪掉一份就自動存進帳號", async ({ page }) => {
  const cloud = await fakeCloud(page, []);
  await page.goto("/my/rosters");
  await page.evaluate(() => localStorage.setItem("class-rosters", JSON.stringify({ state: { rosters: Array.from({ length: 11 }, (_, i) => ({ id: `r${i}`, title: `第 ${i} 班`, names: ["甲"], updatedAt: 1 })) }, version: 0 })));
  await page.goto("/my/rosters?signed-in=1");
  await page.getByRole("button", { name: "加入我的帳號" }).click();
  const last = page.getByRole("button", { name: "編輯第 10 班" });
  await expect(last).toContainText("只在這台");
  await expect(page.getByText("帳號最多存 10 份，「第 10 班」只在這台裝置。刪掉用不到的就會補上。")).toBeVisible();
  await page.getByRole("button", { name: "編輯第 0 班" }).click();
  await page.getByRole("dialog").getByRole("button", { name: /刪除/ }).click();
  const sure = page.getByRole("dialog").getByRole("button", { name: /確定刪除/ });
  if (await sure.count()) await sure.click();
  await expect.poll(() => cloud.sent.some((c) => c.id === "r10"), { timeout: 10_000 }).toBe(true);
  await expect(last).not.toContainText("只在這台");
});

test("登入過期：請老師重新登入，或先不同步繼續用；選過就不再問，之後看頭像", async ({ page }) => {
  const cloud = await fakeCloud(page, []);
  await page.goto("/my/rosters?signed-in=1");
  await expect(page.getByText("已同步帳號")).toBeVisible();
  cloud.status = 401;
  await addRoster(page, "三年二班");
  const ask = page.getByRole("dialog", { name: "登入過期了" });
  await expect(ask).toContainText("有 1 個改動還沒存進帳號", { timeout: 10_000 });
  await ask.getByRole("button", { name: "先不同步，繼續使用" }).click();
  await expect(ask).toHaveCount(0);
  // 照樣能改，換頁也不再問
  await addRoster(page, "三年三班");
  await page.reload();
  await expect(page.getByRole("button", { name: "編輯三年三班" })).toBeVisible();
  await page.getByRole("button", { name: "帳號：teacher@example.com，登入過期" }).click();
  await expect(page.getByRole("menuitem", { name: "重新登入" })).toBeVisible();
  await expect(ask).toHaveCount(0);
  await page.keyboard.press("Escape");
  // 登入回來：沒同步的都送上去
  cloud.status = 200;
  await page.goto("/my/rosters?signed-in=1");
  await expect.poll(() => cloud.sent.map((item) => item.kind)).toEqual(["roster", "roster"]);
  // 之後又過期會再問，按重新登入去 Google
  cloud.status = 401;
  await addRoster(page, "三年四班");
  await page.route("**/api/auth/sign-in/social", (route) => route.fulfill({ json: { url: "https://accounts.google.com/fake", redirect: true } }));
  await page.route("https://accounts.google.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<h1>Google</h1>" }));
  await ask.getByRole("button", { name: "重新登入" }).click({ timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Google" })).toBeVisible();
});

test("桌機：首頁與其他頁的頂列，logo 與每顆按鈕的位置都一樣", async ({ page }) => {
  await withoutScene(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const layout = async (path: string) => {
    await page.goto(path);
    const bar = page.getByRole("banner").first();
    await expect(bar.getByRole("link", { name: "找教具" })).toBeVisible();
    return bar.locator("a, button").evaluateAll((all) => all.map((el) => { const r = el.getBoundingClientRect(); return [el.textContent, Math.round(r.x), Math.round(r.y), Math.round(r.width)]; }));
  };
  const home = await layout("/");
  expect(home).toHaveLength(7);
  for (const path of ["/about", "/privacy", "/sponsor"]) expect(await layout(path), path).toEqual(home);
});

test("滾過頭露出來的底色跟頁面一樣：單元以外是米白，單元頁是暖白", async ({ page }) => {
  await withoutScene(page);
  const under = () => page.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, getComputedStyle(document.querySelector("div.fixed.-z-20")!).backgroundColor]);
  for (const path of ["/", "/about", "/sponsor", "/my/lessons", "/my/shared", "/no-such-page", "/scoreboard/join"]) {
    await page.goto(path);
    await expect.poll(under, path).toEqual(["rgb(248, 243, 232)", "rgb(248, 243, 232)"]);
  }
  await page.goto("/timer");
  await expect.poll(under).toEqual(["rgb(253, 252, 248)", "rgb(253, 252, 248)"]);
});

test("設定卡登入後不寫已同步；沒同步成功才說，點了到對的分頁", async ({ page }) => {
  await withoutScene(page);
  const cloud = await fakeCloud(page, []);
  await page.addInitScript(() => localStorage.setItem("library-sync", JSON.stringify({ state: { user: { id: "u1", email: "teacher@example.com", name: "王老師", image: null }, cursor: 1, known: {}, removed: {}, skipped: {}, links: {} }, version: 0 })));
  for (const [unit, href, title] of [["/draw/wheel", "/my/rosters", "我的名單"], ["/quiz/cannon", "/my/banks", "要用哪份題庫？"]]) {
    cloud.status = 500;
    await page.goto(unit);
    await expect(page.getByRole("link", { name: "還沒同步" })).toHaveAttribute("href", href);
    cloud.status = 200;
    await page.reload();
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "還沒同步" })).toHaveCount(0);
    await expect(page.getByText("已同步")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "登入 Google 同步教材" })).toHaveCount(0);
    await page.evaluate(() => localStorage.removeItem("library-synced-at"));
  }
});
