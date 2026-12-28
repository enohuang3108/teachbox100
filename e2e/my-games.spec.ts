import { expect, test, type Page } from "@playwright/test";
import { decodeFor, encodeFor, type ShareUnit } from "@/lib/share/units";
import { openSetup } from "./open-setup";
import { interceptShare } from "./share-link";
import { withoutScene } from "./without-webgl";

// 同步規則與題庫參照的細節在單元測試；這裡驗老師走得完
// 打包版的 service worker 會接手請求，page.route 攔不到
test.use({ serviceWorkers: "block" });

const question = (text: string) => ({ id: "q", type: "boolean", text, answer: "是" });
const bank = (id: string, title: string, text = "題目") => ({ id, title, questions: [question(text)], off: [], updatedAt: 1 });
const game = (id: string, title: string, unit: ShareUnit, setup: string, from: object | null = null) => ({ v: 1, id, title, unit, setup, bank: from, updatedAt: 1 });

/** 只放一次：之後重新載入不能蓋掉老師改過的 */
async function put(page: Page, key: string, state: object) {
  await page.addInitScript(([k, s]) => localStorage.getItem(k) ?? localStorage.setItem(k, s), [key, JSON.stringify({ state, version: 0 })] as const);
}
const stored = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).state, key);

async function saveAs(page: Page, title: string, button: "儲存" | "更新" = "儲存") {
  await page.getByRole("button", { name: "存成我的遊戲", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "存成我的遊戲" });
  await dialog.getByRole("textbox", { name: "遊戲名稱" }).fill(title);
  await dialog.getByRole("button", { name: button, exact: true }).click();
  return dialog;
}

test("設定卡存一場，從我的教材打開：設定與題庫都在、停在設定頁；題庫改了跟著用新的，刪了改用內建", async ({ page }) => {
  await withoutScene(page);
  // 內容一樣的副本排在前面：要選回原本那一份
  await put(page, "question-banks", { banks: [bank("b0", "自然（副本）"), bank("b1", "自然")] });
  await page.goto("/my/games");
  await expect(page.getByText("還沒有遊戲")).toBeVisible();
  await expect(page.getByRole("link", { name: "我的遊戲" })).toHaveAttribute("aria-current", "page");

  await openSetup(page, "/quiz/territory");
  await page.getByRole("radio", { name: /^自然(?!（)/ }).click();
  await expect(await saveAs(page, "三年二班自然")).toHaveCount(0);
  await expect(page.getByText("已存成「三年二班自然」")).toBeVisible();
  expect((await stored(page, "my-games")).games).toMatchObject([{ title: "三年二班自然", unit: "quiz-territory", bank: { id: "b1", title: "自然" } }]);

  // 之後這個單元改玩別的，題庫也改了名字
  await page.getByRole("radio", { name: "內建題庫" }).click();
  await page.goto("/my/banks");
  await page.getByRole("button", { name: "編輯自然", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "編輯題庫" });
  await editor.getByRole("textbox", { name: /^題庫名稱/ }).fill("自然期末");
  await editor.getByRole("button", { name: "儲存", exact: true }).click();

  await page.getByRole("link", { name: "我的遊戲" }).click();
  const open = page.getByRole("link", { name: "打開三年二班自然" });
  await expect(open).toContainText("題庫：自然期末");
  await open.click();
  await expect(page.getByText("已打開「三年二班自然」")).toBeVisible();
  await expect(page.getByRole("radio", { name: "自然期末" })).toBeChecked();
  await expect(page.getByRole("button", { name: "開始比賽" })).toBeVisible();
  await expect(page).toHaveURL(/\/quiz\/territory$/);

  await page.goto("/my/banks");
  await page.getByRole("button", { name: "刪除自然期末", exact: true }).click();
  await page.getByRole("link", { name: "我的遊戲" }).click();
  await expect(open).toContainText("會用內建題庫");
  await open.click();
  await expect(page.getByText("找不到題庫「自然」，先改用內建題庫")).toBeVisible();
  await expect(page.getByRole("radio", { name: "內建題庫" })).toBeChecked();
  await expect(page.getByRole("button", { name: "開始比賽" })).toBeEnabled();
});

test("打開之後改了再存是更新同一場；換個名字是另一場", async ({ page }) => {
  await withoutScene(page);
  const setup = await encodeFor("wheel", { text: "王一\n陳二", removeOnPick: true });
  await put(page, "my-games", { games: [game("g1", "三年二班抽籤", "wheel", setup)] });
  await page.goto("/my/games");
  await page.getByRole("link", { name: "打開三年二班抽籤" }).click();
  const names = page.getByLabel("名單，一行一個");
  await expect(names).toHaveValue("王一\n陳二");
  await names.fill("王一\n陳二\n林三");
  await page.getByRole("button", { name: "存成我的遊戲", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "存成我的遊戲" });
  await expect(dialog.getByRole("textbox", { name: "遊戲名稱" })).toHaveValue("三年二班抽籤");
  await dialog.getByRole("button", { name: "更新", exact: true }).click();
  await expect(page.getByText("已更新「三年二班抽籤」")).toBeVisible();
  await saveAs(page, "五年一班抽籤");
  await page.locator("[data-sonner-toast]").filter({ hasText: "已存成「五年一班抽籤」" }).getByRole("button", { name: "看我的遊戲" }).click();
  await expect(page.getByRole("link", { name: /^打開/ })).toHaveCount(2);
  const { games } = await stored(page, "my-games");
  expect(games.map((g: { id: string; title: string }) => [g.title, g.id === "g1"])).toEqual([["五年一班抽籤", false], ["三年二班抽籤", true]]);
  expect(await decodeFor("wheel", games[1].setup)).toEqual({ text: "王一\n陳二\n林三", removeOnPick: true });
});

test("改名、刪除與復原、分享帶著現在的題目", async ({ page }) => {
  const shared = await interceptShare(page);
  const quiz = await encodeFor("quiz-cannon", { bank: null, cap: "normal", durability: 5, names: ["獅子", "老鷹"] });
  await put(page, "question-banks", { banks: [bank("b1", "社會", "台北是首都")] });
  await put(page, "my-games", { games: [game("g1", "城堡", "quiz-cannon", quiz, { id: "b1", title: "社會" }), game("g2", "決賽", "quiz-cannon", quiz)] });
  await page.goto("/my/games");

  await page.getByRole("button", { name: "改名城堡" }).click();
  const rename = page.getByRole("dialog", { name: "改名" });
  await rename.getByRole("textbox", { name: "遊戲名稱" }).fill("決賽");
  await expect(rename.getByText("已經有「決賽」了")).toBeVisible();
  await expect(rename.getByRole("button", { name: "儲存" })).toBeDisabled();
  await rename.getByRole("textbox", { name: "遊戲名稱" }).fill("初賽");
  await page.keyboard.press("Enter");
  await expect(rename).toHaveCount(0);
  const link = page.getByRole("link", { name: "打開初賽" });
  await expect(link).toContainText("題庫：社會");

  await page.getByRole("button", { name: "刪除初賽" }).click();
  await expect(link).toHaveCount(0);
  await page.getByRole("button", { name: "復原" }).click();
  await expect(link).toBeVisible();

  await page.getByRole("button", { name: "分享初賽" }).click();
  const { unit, hash } = await shared("/quiz/cannon");
  expect(unit).toBe("quiz-cannon");
  expect(await decodeFor("quiz-cannon", hash)).toMatchObject({ title: "社會", bank: [{ text: "台北是首都" }], names: ["獅子", "老鷹"] });
});

test("存滿 50 場不能再存新的，更新可以；瀏覽器空間不夠時說明，原本的不動", async ({ page }) => {
  await withoutScene(page);
  const setup = await encodeFor("wheel", { text: "王一\n陳二", removeOnPick: true });
  await put(page, "my-games", { games: Array.from({ length: 50 }, (_, i) => game(`g${i}`, `第 ${i} 場`, "wheel", setup)) });
  await openSetup(page, "/draw/wheel");
  await page.getByRole("button", { name: "存成我的遊戲", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "存成我的遊戲" });
  await dialog.getByRole("textbox", { name: "遊戲名稱" }).fill("新的");
  await expect(dialog.getByText("我的遊戲最多 50 場")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "儲存" })).toBeDisabled();
  await dialog.getByRole("textbox", { name: "遊戲名稱" }).fill("第 3 場");
  await dialog.getByRole("button", { name: "更新", exact: true }).click();
  await expect(page.getByText("已更新「第 3 場」")).toBeVisible();

  // 照片把瀏覽器的空間塞滿
  await page.evaluate(() => {
    for (let size = 1 << 20; size >= 1; size >>= 1) for (let i = 0; ; i++) try { localStorage.setItem(`x${size}-${i}`, "x".repeat(size)); } catch { break; }
  });
  await page.getByLabel("名單，一行一個").fill(Array.from({ length: 60 }, (_, i) => `學生${i}號${(i * 7919) % 997}`).join("\n"));
  await saveAs(page, "第 3 場", "更新");
  await expect(dialog.getByText(/瀏覽器存不下了/)).toBeVisible();
  const { games } = await stored(page, "my-games");
  expect(games).toHaveLength(50);
  expect(games[0]).toMatchObject({ id: "g3", title: "第 3 場" });
});

test("登入後遊戲跟著帳號走；不加進帳號的登出後放回來", async ({ page }) => {
  const mine = await encodeFor("dice", { count: 2, mode: "number", faces: ["1", "2", "3", "4", "5", "6"] });
  const cloud = { kind: "game", id: "c1", updatedAt: 1, data: game("c1", "帳號裡的", "dice", mine) };
  const sent: { kind: string; id: string; data: unknown }[] = [];
  await page.route("**/api/library", async (route) => {
    const { cursor, changes } = route.request().postDataJSON() as { cursor: number; changes: typeof sent };
    sent.push(...changes);
    await route.fulfill({ json: { user: { id: "u1", email: "teacher@example.com", name: "王老師", image: null }, items: cursor ? [] : [cloud], cursor: 1, more: false, rejected: [] } });
  });
  await page.route("**/api/auth/sign-out", (route) => route.fulfill({ json: { success: true } }));
  await withoutScene(page);
  await put(page, "my-games", { games: [game("g1", "上一位的", "dice", mine)] });
  await page.goto("/my/games?signed-in=1");
  const ask = page.getByRole("dialog", { name: "把這台的教材加進帳號嗎？" });
  await expect(ask).toContainText("1 場遊戲");
  await ask.getByRole("button", { name: "不要加" }).click();
  await expect(page.getByRole("link", { name: "打開帳號裡的" })).toBeVisible();
  await expect(page.getByRole("link", { name: "打開上一位的" })).toHaveCount(0);

  // 骰子頁沒有題庫與名單，存了照樣會同步
  await openSetup(page, "/draw/dice");
  await saveAs(page, "擲骰子");
  await expect.poll(() => sent.map((c) => c.kind)).toEqual(["game"]);
  await page.goto("/my/games");
  await page.getByRole("button", { name: "刪除帳號裡的" }).click();
  await expect.poll(() => sent.at(-1)).toMatchObject({ kind: "game", id: "c1", data: null });

  await page.getByRole("button", { name: "帳號：teacher@example.com" }).click();
  await page.getByRole("menuitem", { name: "登出" }).click();
  await page.getByRole("dialog", { name: "要登出嗎？" }).getByRole("button", { name: "登出" }).click();
  await expect(page).toHaveURL(/\/my\/banks$/);
  await page.getByRole("link", { name: "我的遊戲" }).click();
  await expect(page.getByRole("link", { name: "打開上一位的" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^打開/ })).toHaveCount(1);
});
