import { expect, test, type Page } from "@playwright/test";
import { decodeFor, encodeFor, type ShareUnit } from "@/lib/share/units";
import { DEFAULT_SETTINGS } from "@/lib/monopoly/types";
import { openSetup } from "./open-setup";
import { interceptShare } from "./share-link";
import { withoutScene } from "./without-webgl";

// 同步規則與題庫參照的細節在單元測試；這裡驗老師走得完
// 打包版的 service worker 會接手請求，page.route 攔不到
test.use({ serviceWorkers: "block" });

const question = (text: string) => ({ id: "q", type: "boolean", text, answer: "是" });
const bank = (id: string, title: string, text = "題目") => ({ id, title, questions: [question(text)], off: [], updatedAt: 1 });
const lesson = (id: string, title: string, unit: ShareUnit, setup: string, from: object | null = null) => ({ v: 1, id, title, unit, setup, bank: from, updatedAt: 1 });

/** 只放一次：之後重新載入不能蓋掉老師改過的 */
async function put(page: Page, key: string, state: object) {
  await page.addInitScript(([k, s]) => localStorage.getItem(k) ?? localStorage.setItem(k, s), [key, JSON.stringify({ state, version: 0 })] as const);
}
const stored = (page: Page, key: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!).state, key);

async function saveAs(page: Page, title: string, button: "儲存" | "更新" = "儲存") {
  await page.getByRole("button", { name: "儲存課程", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "儲存課程" });
  await dialog.getByRole("textbox", { name: "課程名稱" }).fill(title);
  await dialog.getByRole("button", { name: button, exact: true }).click();
  return dialog;
}

test("設定卡存一堂課，從我的教材打開：設定與題庫都在、停在設定頁；題庫改了跟著用新的，刪了改用內建", async ({ page }) => {
  await withoutScene(page);
  // 內容一樣的副本排在前面：要選回原本那一份
  await put(page, "question-banks", { banks: [bank("b0", "自然（副本）"), bank("b1", "自然")] });
  await page.goto("/my/lessons");
  await expect(page.getByText("還沒有課程")).toBeVisible();
  await expect(page.getByRole("link", { name: "課程" })).toHaveAttribute("aria-current", "page");

  await openSetup(page, "/quiz/territory");
  await page.getByRole("radio", { name: /^自然(?!（)/ }).click();
  await expect(await saveAs(page, "三年二班自然")).toHaveCount(0);
  await expect(page.getByText("已儲存「三年二班自然」")).toBeVisible();
  expect((await stored(page, "my-lessons")).lessons).toMatchObject([{ title: "三年二班自然", unit: "quiz-territory", bank: { id: "b1", title: "自然" } }]);

  // 存過一樣的寫「已儲存」，改了設定又能存
  await expect(page.getByRole("button", { name: "已儲存" })).toBeDisabled();
  // 之後這個單元改玩別的，題庫也改了名字
  await page.getByRole("radio", { name: "示範題庫" }).click();
  await expect(page.getByRole("button", { name: "儲存課程", exact: true })).toBeEnabled();
  await page.goto("/my/banks");
  await page.getByRole("button", { name: "編輯自然", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "編輯題庫" });
  await editor.getByRole("textbox", { name: /^題庫名稱/ }).fill("自然期末");
  await editor.getByRole("button", { name: "儲存", exact: true }).click();

  await page.getByRole("link", { name: "課程" }).click();
  const open = page.getByRole("link", { name: "打開三年二班自然" });
  await expect(open).toContainText("題庫：自然期末");
  await open.click();
  await expect(page.getByText("已打開「三年二班自然」")).toBeVisible();
  await expect(page.getByRole("radio", { name: "自然期末" })).toBeChecked();
  await expect(page.getByRole("button", { name: "開始比賽" })).toBeVisible();
  await expect(page).toHaveURL(/\/quiz\/territory$/);

  await page.goto("/my/banks");
  await page.getByRole("button", { name: "刪除自然期末", exact: true }).click();
  await page.getByRole("dialog", { name: "要刪除「自然期末」嗎？" }).getByRole("button", { name: "刪除" }).click();
  await page.getByRole("link", { name: "課程" }).click();
  await expect(open).toContainText("會用示範題庫");
  await open.click();
  await expect(page.getByText("找不到題庫「自然」，先改用示範題庫")).toBeVisible();
  await expect(page.getByRole("radio", { name: "示範題庫" })).toBeChecked();
  await expect(page.getByRole("button", { name: "開始比賽" })).toBeEnabled();
});

test("有自己的題庫、也選了它：示範題庫不再列出來；刪光了才回來", async ({ page }) => {
  await withoutScene(page);
  await put(page, "question-banks", { banks: [bank("b1", "自然")] });
  await openSetup(page, "/quiz/territory");
  const sample = page.getByRole("radio", { name: "示範題庫" }), own = page.getByRole("radio", { name: "自然" });
  await expect(sample).toBeChecked();
  await own.click();
  await expect(sample).toBeVisible(); // 剛點完不抽掉，清單才不會跳
  await openSetup(page, "/quiz/territory");
  await expect(own).toBeChecked();
  await expect(sample).toHaveCount(0);
  await page.getByRole("button", { name: "編輯自然" }).click();
  await page.getByRole("button", { name: "刪除這份題庫" }).click();
  await page.getByRole("button", { name: "再按一次確定刪除" }).click();
  await expect(sample).toBeChecked();
});

test("有題庫的老師第一次打開遊戲：直接選最上面、題數夠的那份；之後選了示範題庫就不再替他選", async ({ page }) => {
  await withoutScene(page);
  const many = { ...bank("b2", "社會"), questions: Array.from({ length: 8 }, (_, i) => ({ ...question(`題目${i}`), id: `q${i}` })) };
  await put(page, "question-banks", { banks: [bank("b1", "只有一題"), many] });
  await openSetup(page, "/quiz/morris");
  await expect(page.getByRole("radio", { name: "社會" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "示範題庫" })).toHaveCount(0);
  // 打開用示範題庫的課程，不會被換成自己的
  await put(page, "my-lessons", { lessons: [lesson("g1", "決賽", "quiz-cannon", await encodeFor("quiz-cannon", { bank: null, cap: "normal", durability: 5, names: ["獅子", "老鷹"] }))] });
  await page.goto("/my/lessons");
  await page.getByRole("link", { name: "打開決賽" }).click();
  await expect(page.getByText("已打開「決賽」")).toBeVisible();
  await expect(page.getByRole("radio", { name: "示範題庫" })).toBeChecked();
});

test("瀏覽器空間滿了：匯入題庫說清楚原因，清單維持原樣；提示在中間下方", async ({ page }) => {
  await withoutScene(page);
  await put(page, "question-banks", { banks: [bank("b1", "自然")] });
  await page.goto("/my/banks");
  await expect(page.getByRole("button", { name: "編輯自然" })).toBeVisible();
  await page.evaluate(() => {
    let size = 1_000_000;
    for (let i = 0; size >= 1; i++) try { localStorage.setItem(`fill-${i}`, "x".repeat(size)); } catch { size = Math.floor(size / 2); }
  });
  await page.getByRole("button", { name: "複製自然" }).click();
  const notice = page.getByText(/^這台裝置的空間滿了/);
  await expect(notice).toBeVisible();
  await page.waitForTimeout(500);
  const box = (await page.locator("[data-sonner-toast]").boundingBox())!, { width, height } = page.viewportSize()!;
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(12);
  expect(box.y).toBeGreaterThan(height * 0.75);
  await expect(page.getByRole("button", { name: /^編輯自然/ })).toHaveCount(1);
  expect((await stored(page, "question-banks")).banks).toHaveLength(1);
});

test("在我的教材按找教具：用視窗開目錄，不離開這一頁；左欄與右上角都是，選了才換頁", async ({ page }) => {
  await withoutScene(page);
  await page.goto("/my/lessons");
  const dialog = page.getByRole("dialog", { name: "找教具" });
  for (const open of [page.getByRole("main").getByRole("button", { name: "找教具" }), page.getByRole("banner").getByRole("button", { name: "找教具" })]) {
    await open.click();
    await expect(dialog.locator("li:not([inert])")).toHaveCount(24);
    await expect(page).toHaveURL(/\/my\/lessons$/);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  }
  await page.getByRole("main").getByRole("button", { name: "找教具" }).click();
  await dialog.getByRole("radio", { name: "單人" }).click();
  await dialog.getByRole("link", { name: "翻牌配對" }).click();
  await expect(page).toHaveURL(/\/memory$/, { timeout: 30_000 });
  await expect(dialog).toHaveCount(0);
});

test("打開之後改了再存是更新同一堂；換個名字是另一堂", async ({ page }) => {
  await withoutScene(page);
  const setup = await encodeFor("wheel", { text: "王一\n陳二", removeOnPick: true });
  await put(page, "my-lessons", { lessons: [lesson("g1", "三年二班抽籤", "wheel", setup)] });
  await page.goto("/my/lessons");
  await page.getByRole("link", { name: "打開三年二班抽籤" }).click();
  const names = page.getByLabel("名單，一行一個");
  await expect(names).toHaveValue("王一\n陳二");
  await names.fill("王一\n陳二\n林三");
  await page.getByRole("button", { name: "儲存課程", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "儲存課程" });
  await expect(dialog.getByRole("textbox", { name: "課程名稱" })).toHaveValue("三年二班抽籤");
  await dialog.getByRole("button", { name: "更新", exact: true }).click();
  await expect(page.getByText("已更新「三年二班抽籤」")).toBeVisible();
  await names.fill("張四\n李五");
  await saveAs(page, "五年一班抽籤");
  await page.locator("[data-sonner-toast]").filter({ hasText: "已儲存「五年一班抽籤」" }).getByRole("button", { name: "看課程" }).click();
  await expect(page.getByRole("link", { name: /^打開/ })).toHaveCount(2);
  const { lessons } = await stored(page, "my-lessons");
  expect(lessons.map((g: { id: string; title: string }) => [g.title, g.id === "g1"])).toEqual([["五年一班抽籤", false], ["三年二班抽籤", true]]);
  expect(await decodeFor("wheel", lessons[1].setup)).toEqual({ text: "王一\n陳二\n林三", removeOnPick: true });
});

test("改名、刪除與復原、分享帶著現在的題目", async ({ page }) => {
  const shared = await interceptShare(page);
  // 用示範題庫的也寫出來；分享的視窗看得出是哪一堂課
  const quiz = await encodeFor("quiz-cannon", { bank: null, cap: "normal", durability: 5, names: ["獅子", "老鷹"] });
  await put(page, "question-banks", { banks: [bank("b1", "社會", "台北是首都")] });
  await put(page, "my-lessons", { lessons: [lesson("g1", "城堡", "quiz-cannon", quiz, { id: "b1", title: "社會" }), lesson("g2", "決賽", "quiz-cannon", quiz)] });
  await page.goto("/my/lessons");

  await page.getByRole("button", { name: "改名城堡" }).click();
  const rename = page.getByRole("dialog", { name: "改名" });
  await rename.getByRole("textbox", { name: "課程名稱" }).fill("決賽");
  await expect(rename.getByText("已經有「決賽」了")).toBeVisible();
  await expect(rename.getByRole("button", { name: "儲存" })).toBeDisabled();
  await rename.getByRole("textbox", { name: "課程名稱" }).fill("初賽");
  await page.keyboard.press("Enter");
  await expect(rename).toHaveCount(0);
  const link = page.getByRole("link", { name: "打開初賽" });
  await expect(link).toContainText("題庫：社會");
  await expect(page.getByRole("link", { name: "打開決賽" })).toContainText("題庫：示範題庫");

  await page.getByRole("button", { name: "刪除初賽" }).click();
  await page.getByRole("dialog", { name: "要刪除「初賽」嗎？" }).getByRole("button", { name: "刪除" }).click();
  await expect(link).toHaveCount(0);
  await page.getByRole("button", { name: "復原" }).click();
  await expect(link).toBeVisible();

  await page.getByRole("button", { name: "分享初賽" }).click();
  await expect(page.getByRole("dialog", { name: "分享「初賽」" })).toContainText("題庫社會");
  const { unit, hash } = await shared("/quiz/cannon");
  expect(unit).toBe("quiz-cannon");
  expect(await decodeFor("quiz-cannon", hash)).toMatchObject({ title: "社會", bank: [{ text: "台北是首都" }], names: ["獅子", "老鷹"] });
});

test("存滿 50 堂不能再存新的，更新可以；瀏覽器空間不夠時說明，原本的不動", async ({ page }) => {
  await withoutScene(page);
  const setup = await encodeFor("wheel", { text: "王一\n陳二", removeOnPick: true });
  await put(page, "my-lessons", { lessons: Array.from({ length: 50 }, (_, i) => lesson(`g${i}`, `第 ${i} 堂`, "wheel", setup)) });
  await openSetup(page, "/draw/wheel");
  await page.getByRole("button", { name: "儲存課程", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "儲存課程" });
  await dialog.getByRole("textbox", { name: "課程名稱" }).fill("新的");
  await expect(dialog.getByText("課程最多 50 堂")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "儲存" })).toBeDisabled();
  await dialog.getByRole("textbox", { name: "課程名稱" }).fill("第 3 堂");
  await dialog.getByRole("button", { name: "更新", exact: true }).click();
  await expect(page.getByText("已更新「第 3 堂」")).toBeVisible();

  // 照片把瀏覽器的空間塞滿
  await page.evaluate(() => {
    for (let size = 1 << 20; size >= 1; size >>= 1) for (let i = 0; ; i++) try { localStorage.setItem(`x${size}-${i}`, "x".repeat(size)); } catch { break; }
  });
  await page.getByLabel("名單，一行一個").fill(Array.from({ length: 60 }, (_, i) => `學生${i}號${(i * 7919) % 997}`).join("\n"));
  await saveAs(page, "第 3 堂", "更新");
  await expect(dialog.getByText(/空間不夠，這次沒有存/)).toBeVisible();
  const { lessons } = await stored(page, "my-lessons");
  expect(lessons).toHaveLength(50);
  expect(lessons[0]).toMatchObject({ id: "g3", title: "第 3 堂" });
});

test("登入後課程跟著帳號走；不加進帳號的登出後放回來", async ({ page }) => {
  const mine = await encodeFor("dice", { count: 2, mode: "number", faces: ["1", "2", "3", "4", "5", "6"] });
  const cloud = { kind: "lesson", id: "c1", updatedAt: 1, data: lesson("c1", "帳號裡的", "dice", mine) };
  const sent: { kind: string; id: string; data: unknown }[] = [];
  await page.route("**/api/library", async (route) => {
    const { cursor, changes } = route.request().postDataJSON() as { cursor: number; changes: typeof sent };
    sent.push(...changes);
    await route.fulfill({ json: { user: { id: "u1", email: "teacher@example.com", name: "王老師", image: null }, items: cursor ? [] : [cloud], cursor: 1, more: false, rejected: [] } });
  });
  await page.route("**/api/auth/sign-out", (route) => route.fulfill({ json: { success: true } }));
  await withoutScene(page);
  await put(page, "my-lessons", { lessons: [lesson("g1", "上一位的", "dice", mine)] });
  await page.goto("/my/lessons?signed-in=1");
  const ask = page.getByRole("dialog", { name: "要把這台裝置的教材加入帳號嗎？" });
  await expect(ask).toContainText("1 堂課");
  await ask.getByRole("button", { name: "不加入" }).click();
  await expect(page.getByRole("link", { name: "打開帳號裡的" })).toBeVisible();
  await expect(page.getByRole("link", { name: "打開上一位的" })).toHaveCount(0);

  // 骰子頁沒有題庫與名單，存了照樣會同步
  await openSetup(page, "/draw/dice");
  await saveAs(page, "擲骰子");
  await expect.poll(() => sent.map((c) => c.kind)).toEqual(["lesson"]);
  await page.goto("/my/lessons");
  await page.getByRole("button", { name: "刪除帳號裡的" }).click();
  await page.getByRole("dialog", { name: "要刪除「帳號裡的」嗎？" }).getByRole("button", { name: "刪除" }).click();
  await expect.poll(() => sent.at(-1)).toMatchObject({ kind: "lesson", id: "c1", data: null });

  await page.getByRole("button", { name: "帳號：teacher@example.com" }).click();
  await page.getByRole("menuitem", { name: "登出" }).click();
  await page.getByRole("dialog", { name: "要登出嗎？" }).getByRole("button", { name: "登出" }).click();
  await expect(page).toHaveURL(/\/my\/lessons$/);
  await expect(page.getByRole("link", { name: "打開上一位的" })).toBeVisible();
  await expect(page.getByRole("link", { name: /^打開/ })).toHaveCount(1);
});

const wheelProgress = { round: { text: "甲\n乙\n丙", removeOnPick: true }, progress: { removed: [0], history: ["甲"], result: null, rotation: 0 } };
const inTab = (page: Page, key: string, value: object) => page.addInitScript(([k, v]) => sessionStorage.getItem(k) ?? sessionStorage.setItem(k, v), [key, JSON.stringify(value)] as const);

test("上次的還沒結束，打開課程先問：可以接著玩原本的，也可以開始新的", async ({ page }) => {
  await withoutScene(page);
  await inTab(page, "draw-wheel", wheelProgress);
  await put(page, "my-lessons", { lessons: [lesson("l1", "五年一班抽籤", "wheel", await encodeFor("wheel", { text: "王一\n陳二", removeOnPick: true }))] });
  const open = async () => {
    await page.goto("/my/lessons");
    await page.getByRole("link", { name: "打開五年一班抽籤" }).click();
    const ask = page.getByRole("dialog", { name: "上次的還沒結束" });
    await expect(ask).toContainText("抽過的紀錄會清掉");
    return ask;
  };
  await (await open()).getByRole("button", { name: "接著玩原本的" }).click();
  // 原本那一輪還在，設定卡沒有跳出來
  await expect(page.getByRole("button", { name: "離開" })).toBeVisible();
  await expect(page.getByRole("button", { name: "儲存課程" })).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("draw-wheel")!).progress.history)).toEqual(["甲"]);

  await (await open()).getByRole("button", { name: "開始新的" }).click();
  await expect(page.getByLabel("名單，一行一個")).toHaveValue("王一\n陳二");
  await expect(page.getByRole("button", { name: "開始", exact: true })).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("draw-wheel"))).toBeNull();
});

const quiz = { bank: null, cap: "hard" } as const;
const halfway = [
  { name: "大富翁", path: "/monopoly", start: ["開始遊戲"], setup: () => encodeFor("monopoly", { settings: DEFAULT_SETTINGS, players: Array.from({ length: DEFAULT_SETTINGS.playerCount }, (_, i) => ({ name: `第${i}組`, color: "#f43f5e", character: "cat" })), questions: null }), unit: "monopoly" },
  { name: "勇者大冒險", path: "/quiz/quest", start: ["開始闖關", "開始挑戰"], setup: () => encodeFor("quiz-quest", { ...quiz, monsters: 6, hearts: 3 }), unit: "quiz-quest" },
  { name: "終極密碼", path: "/ultimate-password", start: ["開始遊戲"], setup: () => encodeFor("ultimate-password", { ...quiz, low: 1, high: 64, minutes: 5 }), unit: "ultimate-password" },
] as const;
for (const { name, path, start, setup, unit } of halfway) {
  test(`${name}玩到一半，接著玩會回到原本那一局，開始新的回到設定頁`, async ({ page }) => {
    await withoutScene(page);
    await put(page, "my-lessons", { lessons: [lesson("l1", "數學課", unit, await setup())] });
    await openSetup(page, path);
    for (const label of start) await page.getByRole("button", { name: label }).click();
    const leave = page.getByRole("button", { name: "離開" });
    await expect(leave).toBeVisible();
    const ask = page.getByRole("dialog", { name: "上次的還沒結束" });
    for (const choice of ["接著玩原本的", "開始新的"]) {
      await page.goto("/my/lessons");
      await page.getByRole("link", { name: "打開數學課" }).click();
      await expect(ask).toContainText("玩到一半的進度會清掉");
      await ask.getByRole("button", { name: choice }).click();
      await expect(ask).toHaveCount(0);
      if (choice === "接著玩原本的") await expect(leave).toBeVisible();
    }
    await expect(page.getByRole("button", { name: start[0] })).toBeVisible();
    await expect(leave).toHaveCount(0);
    await expect(page.getByText("已打開「數學課」")).toBeVisible();
  });
}

test("計分板：同一班留著分數；換一班先問，選新的才歸零", async ({ page }) => {
  await withoutScene(page);
  const team = (names: string[], step: number) => encodeFor("scoreboard", { mode: "groups", names, step });
  await put(page, "scoreboard", { mode: "groups", step: 1, sound: true, teams: [{ id: 0, name: "獅子", score: 7 }, { id: 1, name: "老虎", score: 3 }], duel: [{ id: 0, name: "紅隊", score: 0 }, { id: 1, name: "藍隊", score: 0 }] });
  await put(page, "my-lessons", { lessons: [lesson("l1", "三年二班", "scoreboard", await team(["獅子", "老虎"], 5)), lesson("l2", "五年一班", "scoreboard", await team(["大象", "企鵝"], 2))] });
  const scores = async () => (await stored(page, "scoreboard")).teams.map((t: { name: string; score: number }) => [t.name, t.score]);

  await page.goto("/my/lessons");
  await page.getByRole("link", { name: "打開三年二班" }).click();
  await expect(page.getByText("已打開「三年二班」")).toBeVisible();
  expect(await scores()).toEqual([["獅子", 7], ["老虎", 3]]);
  expect((await stored(page, "scoreboard")).step).toBe(5);

  await page.goto("/my/lessons");
  await page.getByRole("link", { name: "打開五年一班" }).click();
  const ask = page.getByRole("dialog", { name: "上次的還沒結束" });
  await expect(ask).toContainText("現在的分數會清掉");
  await page.keyboard.press("Escape");
  await expect(ask).toHaveCount(0);
  expect(await scores()).toEqual([["獅子", 7], ["老虎", 3]]);

  await page.goto("/my/lessons");
  await page.getByRole("link", { name: "打開五年一班" }).click();
  await ask.getByRole("button", { name: "開始新的" }).click();
  await expect(page.getByText("已打開「五年一班」")).toBeVisible();
  expect(await scores()).toEqual([["大象", 0], ["企鵝", 0]]);
});

test("登入後每堂課有分享開關：開了出 QR code，改過能更新、網址不變；關掉與刪除都先問", async ({ page }) => {
  const quiz = await encodeFor("quiz-cannon", { bank: null, cap: "normal", durability: 5, names: ["獅子", "老鷹"] });
  await put(page, "question-banks", { banks: [bank("b1", "社會", "台北是首都")] });
  await put(page, "my-lessons", { lessons: [lesson("g1", "決賽", "quiz-cannon", quiz, { id: "b1", title: "社會" })] });
  let links: Record<string, { id: string; expiresAt: number; basis: string }> = {};
  const calls: string[] = [];
  await page.route("**/api/library", (route) => route.fulfill({ json: { user: { id: "u1", email: "teacher@example.com", name: "王老師", image: null }, items: [], cursor: 1, more: false, rejected: [], sharing: { author: "", player: "", mine: {}, banks: {} }, links } }));
  await page.route("**/api/library/links", (route) => {
    const { lessonId, basis } = route.request().postDataJSON() as { lessonId: string; basis: string };
    calls.push(route.request().method());
    links = route.request().method() === "POST" ? { [lessonId]: { id: "abcdEFGH", expiresAt: Date.now() + 365 * 864e5, basis } } : {};
    return route.fulfill({ json: links });
  });
  await page.goto("/my/lessons?signed-in=1");
  await page.getByRole("button", { name: "加入我的帳號" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "決賽" });
  await expect(row.getByRole("button", { name: /分享/ })).toHaveCount(1); // 只有一個分享的地方
  await row.getByRole("button", { name: "分享課程決賽" }).click();
  const card = page.getByRole("dialog", { name: "分享「決賽」" });
  await expect(card.getByRole("img", { name: "課程的 QR code" })).toHaveAttribute("data-join-url", /\/s\/abcdEFGH$/);
  await expect(card).toContainText("題庫社會");
  await page.keyboard.press("Escape");
  await expect(row).toContainText("分享中");
  await expect(row.getByRole("button", { name: "更新分享內容" })).toHaveCount(0);

  // 題庫改過：連結還是舊的，按了才換
  await page.goto("/my/banks");
  await page.getByRole("button", { name: "編輯社會" }).click();
  const editor = page.getByRole("dialog", { name: "編輯題庫" });
  await editor.getByRole("textbox", { name: "第 1 題題目" }).fill("臺北是首都");
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  const asked = page.getByRole("dialog", { name: "要讓別人也看到新內容嗎？" });
  await expect(asked).toContainText("有 1 堂分享中的課程在用這份題庫");
  await asked.getByRole("button", { name: "先不要" }).click();
  await page.getByRole("link", { name: "課程" }).click();
  await row.getByRole("button", { name: "更新分享內容" }).click();
  await expect(card.getByLabel("分享連結")).toHaveValue(/\/s\/abcdEFGH$/);
  await page.keyboard.press("Escape");
  await expect(row.getByRole("button", { name: "更新分享內容" })).toHaveCount(0);

  // 再改一次，當場就更新：網址不變，清單上不用再按
  await page.goto("/my/banks");
  await page.getByRole("button", { name: "編輯社會" }).click();
  await editor.getByRole("textbox", { name: "第 1 題題目" }).fill("臺北市是首都");
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await asked.getByRole("button", { name: "更新" }).click();
  await expect(page.getByText("別人看到的已經是新內容")).toBeVisible();
  await page.getByRole("link", { name: "課程" }).click();
  await expect(row).toContainText("分享中");
  await expect(row.getByRole("button", { name: "更新分享內容" })).toHaveCount(0);

  await row.getByRole("button", { name: "刪除決賽" }).click();
  await page.getByRole("dialog", { name: "要刪除「決賽」嗎？" }).getByRole("button", { name: "取消" }).click();
  await row.getByRole("button", { name: "停止分享決賽" }).click();
  await page.getByRole("dialog", { name: "要停止分享嗎？" }).getByRole("button", { name: "停止分享" }).click();
  await expect(row.getByRole("button", { name: "分享課程決賽" })).toBeVisible();
  expect(calls).toEqual(["POST", "POST", "POST", "DELETE"]);
});

test("登入後在遊戲設定分享：自動存成一堂課、用那堂課的連結；一樣的設定不多存，能改名與停止", async ({ page }) => {
  await withoutScene(page);
  type Item = { kind: string; id: string; updatedAt: number; data: unknown };
  let links: Record<string, { id: string; expiresAt: number; basis: string }> = {};
  const calls: string[] = [], copies: string[] = [];
  await page.route("**/api/library", (route) => {
    const { changes } = route.request().postDataJSON() as { changes: Item[] };
    calls.push(...changes.filter((c) => c.kind === "lesson" && c.data).map(() => "lesson"));
    return route.fulfill({ json: { user: { id: "u1", email: "teacher@example.com", name: "王老師", image: null }, items: [], cursor: 1, more: false, rejected: [], sharing: { author: "", player: "", mine: {}, banks: {} }, links } });
  });
  await page.route("**/api/library/links", (route) => {
    const { lessonId, basis } = route.request().postDataJSON() as { lessonId: string; basis: string };
    calls.push(route.request().method());
    links = route.request().method() === "POST" ? { ...links, [lessonId]: { id: "abcdEFGH", expiresAt: Date.now() + 365 * 864e5, basis } } : {};
    return route.fulfill({ json: links });
  });
  await page.route("**/api/share", (route) => { copies.push("copy"); return route.fulfill({ json: { id: "ZZZZzzzz", expiresAt: Date.now() + 365 * 864e5 } }); });
  await put(page, "library-sync", { user: { id: "u1", email: "teacher@example.com", name: "王老師", image: null }, cursor: 1, known: {}, removed: {}, skipped: {}, links: {} });
  await openSetup(page, "/draw/wheel");
  await page.getByLabel("名單，一行一個").fill("王一\n陳二");
  const share = page.getByRole("button", { name: "分享課程", exact: true });
  await share.click();
  const card = page.getByRole("dialog", { name: /^分享「抽籤轉盤 \d+\/\d+」$/ });
  await expect(card.getByLabel("分享連結")).toHaveValue(/\/s\/abcdEFGH$/);
  // 課程先進帳號，伺服器才認得
  expect(calls).toEqual(["lesson", "POST"]);

  await card.getByRole("button", { name: "改名" }).click();
  await page.getByRole("textbox", { name: "課程名稱" }).fill("三年二班抽籤");
  await page.keyboard.press("Enter");
  const renamed = page.getByRole("dialog", { name: "分享「三年二班抽籤」" });
  await expect(renamed.getByLabel("分享連結")).toHaveValue(/\/s\/abcdEFGH$/);
  await page.keyboard.press("Escape");

  // 改名跟「我的教材」是同一堂課，也會存進帳號
  await expect.poll(() => calls.filter((c) => c === "lesson").length, { timeout: 10_000 }).toBeGreaterThan(1);
  // 沒改過再按一次：同一堂、同一個連結
  await share.click();
  await expect(renamed.getByLabel("分享連結")).toHaveValue(/\/s\/abcdEFGH$/);
  expect((await stored(page, "my-lessons")).lessons).toHaveLength(1);
  // Esc 只取消改名，視窗還在
  await renamed.getByRole("button", { name: "改名" }).click();
  await renamed.getByRole("textbox", { name: "課程名稱" }).fill("不要這個");
  await page.keyboard.press("Escape");
  await expect(renamed.getByRole("button", { name: "改名" })).toBeVisible();
  await renamed.getByRole("button", { name: "停止分享" }).click();
  await page.getByRole("dialog", { name: "要停止分享嗎？" }).getByRole("button", { name: "停止分享" }).click();
  await expect(page.getByRole("dialog", { name: /分享/ })).toHaveCount(0);
  expect(calls.filter((c) => c !== "lesson")).toEqual(["POST", "DELETE"]);
  expect(copies).toEqual([]);
});

test("登入後分享：QR code 出來時是同一個視窗，不會關掉重開閃一下，大小也不變", async ({ page }) => {
  await withoutScene(page);
  let links = {}, go = () => {};
  const held = new Promise<void>((done) => (go = done));
  await page.route("**/api/library", (route) => route.fulfill({ json: { user: { id: "u1", email: "t@example.com", name: "王", image: null }, items: [], cursor: 1, more: false, rejected: [], links } }));
  await page.route("**/api/library/links", async (route) => {
    const { lessonId, basis } = route.request().postDataJSON() as { lessonId: string; basis: string };
    await held;
    links = { [lessonId]: { id: "abcdEFGH", basis } };
    return route.fulfill({ json: links });
  });
  await put(page, "library-sync", { user: { id: "u1", email: "t@example.com", name: "王", image: null }, cursor: 1, known: {}, removed: {}, skipped: {}, links: {} });
  await openSetup(page, "/draw/wheel");
  await page.getByRole("button", { name: "分享課程", exact: true }).click();
  const card = page.getByRole("dialog", { name: /^分享「抽籤轉盤 \d+\/\d+」$/ });
  await expect(card.getByLabel("分享連結")).toHaveValue("產生中…");
  await card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const before = await card.boundingBox();
  await card.evaluate((el) => el.setAttribute("data-same", ""));
  go();
  await expect(card.getByLabel("分享連結")).toHaveValue(/\/s\/abcdEFGH$/);
  await expect(card.getByRole("img", { name: "課程的 QR code" })).toBeVisible();
  await expect(card).toHaveAttribute("data-same");
  expect(await card.boundingBox()).toEqual(before);
});

test("登入還沒處理完就換頁分享：等登入完成，給收得回來的那種連結", async ({ page }) => {
  await withoutScene(page);
  const copies: string[] = [], waiting: (() => void)[] = [];
  let links = {}, held = true, asked = 0;
  await page.route("**/api/library", async (route) => {
    asked++;
    if (held) await new Promise<void>((go) => waiting.push(go));
    // 換頁之後，前一頁的請求已經沒有人等
    await route.fulfill({ json: { user: { id: "u1", email: "t@example.com", name: "王", image: null }, items: [], cursor: 1, more: false, rejected: [], sharing: { author: "", player: "", mine: {}, banks: {} }, links } }).catch(() => {});
  });
  await page.route("**/api/library/links", (route) => {
    const { lessonId, basis } = route.request().postDataJSON() as { lessonId: string; basis: string };
    links = { [lessonId]: { id: "abcdEFGH", basis } };
    return route.fulfill({ json: links });
  });
  await page.route("**/api/share", (route) => { copies.push("copy"); return route.fulfill({ json: { id: "ZZZZzzzz", expiresAt: Date.now() + 365 * 864e5 } }); });
  await page.goto("/my/lessons?signed-in=1");
  await expect.poll(() => asked).toBe(1);
  await openSetup(page, "/draw/wheel");
  await expect.poll(() => asked).toBe(2); // 換了一頁，接著把登入做完
  await page.getByLabel("名單，一行一個").fill("王一\n陳二");
  await page.getByRole("button", { name: "分享課程", exact: true }).click();
  const link = page.getByRole("dialog", { name: /^分享「抽籤轉盤/ }).getByLabel("分享連結");
  await expect(link).toHaveValue("產生中…");
  held = false;
  waiting.forEach((go) => go());
  await expect(link).toHaveValue(/\/s\/abcdEFGH$/);
  await expect(page.getByRole("dialog").getByRole("button", { name: "停止分享" })).toBeVisible();
  expect(copies).toEqual([]);
});

test("登入還沒處理完就分享，又要先問教材加不加入：答完接著給連結", async ({ page }) => {
  await withoutScene(page);
  let links = {}, go = () => {};
  const held = new Promise<void>((done) => (go = done));
  await page.route("**/api/library", async (route) => {
    await held;
    await route.fulfill({ json: { user: { id: "u1", email: "t@example.com", name: "王", image: null }, items: [], cursor: 1, more: false, rejected: [], sharing: { author: "", player: "", mine: {}, banks: {} }, links } });
  });
  await page.route("**/api/library/links", (route) => {
    const { lessonId, basis } = route.request().postDataJSON() as { lessonId: string; basis: string };
    links = { [lessonId]: { id: "abcdEFGH", basis } };
    return route.fulfill({ json: links });
  });
  await put(page, "class-rosters", { rosters: [{ id: "r1", title: "三年二班", names: ["王小明"], updatedAt: 1 }] });
  await openSetup(page, "/draw/wheel?signed-in=1");
  await page.getByLabel("名單，一行一個").fill("王一\n陳二");
  await page.getByRole("button", { name: "分享課程", exact: true }).click();
  await expect(page.getByLabel("分享連結")).toHaveValue("產生中…");
  go();
  await page.getByRole("button", { name: "加入我的帳號" }).click();
  await expect(page.getByLabel("分享連結")).toHaveValue(/\/s\/abcdEFGH$/);
});

test("登入還沒處理完就分享，選不加入：照打開那一刻的內容給連結，不存進帳號", async ({ page }) => {
  await withoutScene(page);
  let go = () => {};
  const held = new Promise<void>((done) => (go = done)), sent: string[] = [], copies: string[] = [];
  await page.route("**/api/library", async (route) => {
    sent.push(...(route.request().postDataJSON() as { changes: { kind: string }[] }).changes.map((c) => c.kind));
    await held;
    await route.fulfill({ json: { user: { id: "u1", email: "t@example.com", name: "王", image: null }, items: [], cursor: 1, more: false, rejected: [], sharing: { author: "", player: "", mine: {}, banks: {} }, links: {} } });
  });
  await page.route("**/api/share", (route) => { copies.push((route.request().postDataJSON() as { hash: string }).hash); return route.fulfill({ json: { id: "ZZZZzzzz", expiresAt: Date.now() + 365 * 864e5 } }); });
  await put(page, "question-banks", { banks: [bank("b1", "社會", "台北是首都")] });
  await put(page, "my-lessons", { lessons: [lesson("g1", "決賽", "quiz-cannon", await encodeFor("quiz-cannon", { bank: null, cap: "normal", durability: 5, names: ["獅子", "老鷹"] }), { id: "b1", title: "社會" })] });
  await page.goto("/my/lessons?signed-in=1");
  await page.getByRole("button", { name: "分享決賽" }).click();
  await expect(page.getByLabel("分享連結")).toHaveValue("產生中…");
  go();
  await page.getByRole("button", { name: "不加入" }).click();
  await expect(page.getByLabel("分享連結")).toHaveValue(/\/s\/ZZZZzzzz$/);
  expect(JSON.stringify(await decodeFor("quiz-cannon", copies[0]))).toContain("台北是首都");
  expect(sent).toEqual([]);
});

test("從 Google 按上一頁回來再分享：接著確認登入，不會一直產生中", async ({ page }) => {
  await withoutScene(page);
  const shared = await interceptShare(page);
  await page.route("**/api/library", (route) => route.fulfill({ status: 401, json: {} }));
  await openSetup(page, "/draw/wheel");
  // 瀏覽器原封不動還原這一頁：記號在，頁面沒有重新載入
  await page.evaluate(() => sessionStorage.setItem("sync-arriving", "1"));
  await page.getByRole("button", { name: "分享課程", exact: true }).click();
  await shared("/draw/wheel");
  await expect(page.getByLabel("分享連結")).toHaveValue(/\/s\//);
});

test("去 Google 又取消：不說登入過期，照沒登入的分享", async ({ page }) => {
  await withoutScene(page);
  const shared = await interceptShare(page);
  await page.route("**/api/library", (route) => route.fulfill({ status: 401, json: {} }));
  await page.route("**/api/auth/sign-in/social", (route) => route.fulfill({ json: { url: "/draw/wheel" } }));
  await page.goto("/my/lessons");
  await page.getByRole("button", { name: "登入 Google 同步教材" }).click();
  await page.waitForURL("**/draw/wheel");
  await openSetup(page, "/draw/wheel");
  await page.getByRole("button", { name: "分享課程", exact: true }).click();
  await shared("/draw/wheel");
  await expect(page.getByRole("dialog", { name: "登入過期了" })).toHaveCount(0);
});

test("我的教材：確認視窗打開時，留給捲軸的那一條也跟著變暗", async ({ page }) => {
  await put(page, "my-lessons", { lessons: [lesson("g1", "決賽", "wheel", await encodeFor("wheel", { text: "王一\n陳二", removeOnPick: true }))] });
  const user = { id: "u1", email: "t@example.com", name: "王", image: null }, links = { g1: { id: "abcdEFGH", basis: "" } };
  await page.route("**/api/library", (route) => route.fulfill({ json: { user, items: [], cursor: 1, more: false, rejected: [], links } }));
  await put(page, "library-sync", { user, cursor: 1, known: { "lesson:g1": 1 }, removed: {}, skipped: {}, links });
  await page.goto("/my/lessons");
  const strip = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const before = await strip();
  await page.getByRole("button", { name: "刪除決賽" }).click();
  await expect(page.getByRole("dialog", { name: "要刪除「決賽」嗎？" })).toBeVisible();
  expect(await strip()).not.toBe(before);
  await page.getByRole("button", { name: "取消" }).click();
  await expect.poll(strip).toBe(before);
});

test("登入後課程已經滿 50 堂：照樣分享得出去，是一年後失效的那種", async ({ page }) => {
  await withoutScene(page);
  const shared = await interceptShare(page);
  await page.route("**/api/library", (route) => route.fulfill({ json: { user: { id: "u1", email: "t@example.com", name: "王", image: null }, items: [], cursor: 1, more: false, rejected: [] } }));
  const setup = await encodeFor("wheel", { text: "王一\n陳二", removeOnPick: true });
  const lessons = Array.from({ length: 50 }, (_, i) => lesson(`g${i}`, `第 ${i} 堂`, "wheel", setup));
  await put(page, "my-lessons", { lessons });
  await put(page, "library-sync", { user: { id: "u1", email: "t@example.com", name: "王", image: null }, cursor: 1, known: Object.fromEntries(lessons.map((l) => [`lesson:${l.id}`, 1])), removed: {}, skipped: {}, links: {} });
  await openSetup(page, "/draw/dice");
  await page.getByRole("button", { name: "分享課程", exact: true }).click();
  await shared("/draw/dice");
  await expect(page.getByRole("dialog", { name: "分享「骰子」" })).toContainText(/失效日20\d\d年\d+月\d+日/);
  expect((await stored(page, "my-lessons")).lessons).toHaveLength(50);
});

test("登入與沒登入，分享視窗寫一樣的資訊：哪個遊戲、用哪份題庫", async ({ page }) => {
  await withoutScene(page);
  const shared = await interceptShare(page);
  let links = {};
  await page.route("**/api/library", (route) => route.fulfill({ json: { user: { id: "u1", email: "t@example.com", name: "王", image: null }, items: [], cursor: 1, more: false, rejected: [], links } }));
  await page.route("**/api/library/links", (route) => {
    const { lessonId, basis } = route.request().postDataJSON() as { lessonId: string; basis: string };
    links = { [lessonId]: { id: "abcdEFGH", basis } };
    return route.fulfill({ json: links });
  });
  const share = page.getByRole("button", { name: "分享課程", exact: true });
  const card = page.getByRole("dialog", { name: /^分享「/ });
  const same = async () => {
    await expect(card.getByText("遊戲", { exact: true }).locator("..")).toHaveText("遊戲城堡戰");
    await expect(card.getByText("題庫", { exact: true }).locator("..")).toHaveText("題庫示範題庫");
  };
  await openSetup(page, "/quiz/cannon");
  await page.getByRole("button", { name: "輔助", exact: true }).click();
  await share.click();
  await shared("/quiz/cannon");
  await same();
  await page.evaluate(() => localStorage.setItem("library-sync", JSON.stringify({ state: { user: { id: "u1", email: "t@example.com", name: "王", image: null }, cursor: 1, known: {}, removed: {}, skipped: {}, links: {} }, version: 0 })));
  await page.reload();
  await page.getByRole("button", { name: "輔助", exact: true }).click();
  await share.click();
  await expect(page.getByRole("dialog", { name: /^分享「城堡戰 \d+\/\d+」$/ })).toBeVisible();
  await same();
});

test("沒登入分享：寫哪一天失效，沒有停止分享", async ({ page }) => {
  await withoutScene(page);
  const shared = await interceptShare(page);
  await openSetup(page, "/draw/wheel");
  await page.getByRole("button", { name: "分享課程", exact: true }).click();
  await shared("/draw/wheel");
  const card = page.getByRole("dialog", { name: "分享「抽籤轉盤」" });
  await expect(card).toContainText(/失效日20\d\d年\d+月\d+日/);
  await expect(card).not.toContainText("給誰用");
});

test("分享太頻繁：倒數幾秒，數完自動再試", async ({ page }) => {
  await withoutScene(page);
  let tries = 0;
  await page.route("**/api/share", (route) =>
    ++tries === 1 ? route.fulfill({ status: 429, json: { error: "minute", wait: 3 } }) : route.fulfill({ json: { id: "abcdEFGH", expiresAt: Date.now() + 365 * 864e5 } }));
  await openSetup(page, "/draw/dice");
  await page.getByRole("button", { name: "分享課程", exact: true }).click();
  const card = page.getByRole("dialog", { name: "分享「骰子」" });
  await expect(card).toContainText("分享太頻繁");
  await expect(card.getByRole("button", { name: /^[1-3] 秒後自動再試$/ })).toBeDisabled();
  await expect(card.getByLabel("分享連結")).toHaveValue(/\/s\/abcdEFGH$/, { timeout: 10_000 });
  expect(tries).toBe(2);
});
