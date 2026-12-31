import { expect, test, type Page } from "@playwright/test";
import { fillFirst } from "./new-bank";
import { openSetup } from "./open-setup";
import { withoutScene } from "./without-webgl";

// 代碼、更新與次數限制的規則由單元測試保護；這裡用假的伺服器，只驗畫面接得起來
test.use({ serviceWorkers: "block" }); // 打包版的 service worker 會接手請求，page.route 攔不到

const CODE = "K7M3QP";
const question = (n: number, text: string) => ({ id: `q${n}`, type: "boolean", text, answer: "是", difficulty: "easy" });
const shared = (version: number, word: string) => ({ id: "from-1", code: CODE, version, title: "自然太陽", author: "阿明老師", questions: Array.from({ length: 8 }, (_, i) => question(i, `${word}第 ${i + 1} 題`)) });

/** 作者那一邊：改 bank 就是作者改了題目，null 是停止分享 */
async function fakeAuthor(page: Page) {
  const author = { bank: shared(1, "舊") as ReturnType<typeof shared> | null, removed: false, down: false, plays: [] as object[], looked: [] as string[], followed: 0 };
  await page.route("**/api/bank-codes/play", async (route) => {
    author.plays.push(route.request().postDataJSON() as object);
    await route.fulfill({ status: 204 });
  });
  await page.route("**/api/bank-codes", async (route) => {
    if (author.down) return route.abort();
    const body = route.request().postDataJSON() as { code?: string; banks?: { id: string; version: number }[] };
    if (body.code) author.looked.push(body.code);
    if (body.code) return author.bank && body.code === CODE ? route.fulfill({ json: author.bank }) : route.fulfill({ status: 404, json: {} });
    author.followed++;
    const [mine] = body.banks!;
    const answer = author.removed ? { state: "removed" } : !author.bank ? { state: "closed" } : author.bank.version > mine.version ? { state: "new", bank: author.bank } : { state: "same", author: author.bank.author };
    await route.fulfill({ json: { banks: [{ id: mine.id, ...answer }], next: 1 } });
  });
  return author;
}
const joinByLink = async (page: Page) => {
  await page.goto(`/b/${CODE.toLowerCase()}`);
  const dialog = page.getByRole("dialog", { name: "用題庫代碼加入" });
  await expect(dialog.getByText("8 題，阿明老師")).toBeVisible();
  // 代碼用完就從網址拿掉
  expect(new URL(page.url()).hash).toBe("");
  await dialog.getByRole("button", { name: "加入我的題庫" }).click();
  await expect(page.getByRole("button", { name: "查看自然太陽" })).toContainText("來自阿明老師");
};

test("用連結加入別人的題庫：不能直接改，另存之後才可以", async ({ page }) => {
  await fakeAuthor(page);
  await joinByLink(page);
  await expect(page.getByRole("button", { name: "分享自然太陽" })).toHaveCount(0);
  await page.getByRole("button", { name: "查看自然太陽" }).click();
  const viewer = page.getByRole("dialog", { name: "自然太陽" });
  await expect(viewer.getByText("舊第 8 題")).toBeVisible();
  await expect(viewer.getByRole("textbox")).toHaveCount(0);
  await viewer.getByRole("button", { name: "另存成我的題庫" }).click();
  await page.getByRole("button", { name: "編輯自然太陽" }).click();
  await expect(page.getByRole("dialog", { name: "編輯題庫" })).toBeVisible();
});

test("作者收回後留著最後一版，打錯代碼會說明；管理者下架才從清單移除", async ({ page }) => {
  const author = await fakeAuthor(page);
  await joinByLink(page);
  author.bank = null;
  await page.reload();
  const row = page.getByRole("button", { name: "查看自然太陽" });
  await expect(row).toContainText("已停止更新");
  await row.click();
  await expect(page.getByRole("dialog").getByText("舊第 1 題")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "公開題庫" }).click();
  const find = page.getByRole("searchbox", { name: "找題庫或輸入題庫代碼" });
  await find.fill("AAAAAA");
  await expect(page.getByText(/^找不到這個代碼/)).toBeVisible();
  author.removed = true;
  await page.goto("/my/banks");
  await expect(page.getByText("「自然太陽」已下架，從你的題庫移除了")).toBeVisible();
  await expect(row).toHaveCount(0);
});

test("公開題庫的搜尋框直接打代碼或貼連結，找得到那一份並加入", async ({ page }) => {
  await fakeAuthor(page);
  const urls: string[] = [];
  await page.route("**/api/public-banks?*", (route) => {
    urls.push(route.request().url());
    return route.fulfill({ json: { banks: [], next: null } });
  });
  await page.goto("/my/shared");
  const find = page.getByRole("searchbox", { name: "找題庫或輸入題庫代碼" });
  await find.fill(CODE.toLowerCase());
  await expect(page.getByRole("button", { name: "預覽自然太陽" })).toBeVisible();
  await find.fill("太陽");
  await expect(page.getByText("沒有符合的題庫")).toBeVisible();
  await find.fill(`https://teachbox100.com/b/${CODE}`);
  await page.getByRole("button", { name: "把自然太陽加入我的題庫" }).click();
  await expect(page.getByRole("button", { name: "預覽自然太陽" })).toContainText("已加入");
  // 能用的代碼不進網址；沒有這個代碼才當一般的字找
  expect(urls.filter((url) => url.toUpperCase().includes(CODE))).toEqual([]);
  await find.fill("planet");
  await expect.poll(() => urls.some((url) => url.includes("query=planet"))).toBe(true);
});

test("「使用分享連結」也收 6 碼；打 8 碼不會多查一次", async ({ page }) => {
  await withoutScene(page);
  const author = await fakeAuthor(page);
  await page.route("**/api/share/*", (route) => route.fulfill({ json: { game: "領地戰" } }));
  await page.goto("/privacy");
  await page.getByRole("button", { name: "使用分享連結", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "使用分享連結" });
  await dialog.getByRole("textbox", { name: "分享代碼" }).pressSequentially("acdeFGHJ");
  await expect(dialog.getByText("領地戰")).toBeVisible();
  expect(author.looked).toEqual([]);
  await dialog.getByRole("textbox", { name: "分享代碼" }).fill("k7m 3qp");
  await expect(dialog.getByText("自然太陽")).toBeVisible();
  await dialog.getByRole("button", { name: "加入我的題庫" }).click();
  await expect(page).toHaveURL(/\/my\/banks$/);
  await expect(page.getByRole("button", { name: "查看自然太陽" })).toBeVisible();
});

test("在遊戲設定用代碼加入就選好；按開始拿到剛改的題目，開局後再改也不變", async ({ page }) => {
  const author = await fakeAuthor(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem("ultimate-password-game")) localStorage.setItem("ultimate-password-game", JSON.stringify({ state: { bankId: null, cap: "hard", ordered: true, sound: false, low: 1, high: 25, minutes: 0 }, version: 2 }));
  });
  await openSetup(page, "/ultimate-password");
  await page.getByRole("button", { name: "搜尋公開題庫" }).click();
  await page.getByRole("searchbox", { name: "找題庫或輸入題庫代碼" }).fill(CODE);
  await page.getByRole("button", { name: "把自然太陽加入我的題庫" }).click();
  await expect(page.getByRole("radio", { name: /自然太陽/ })).toBeChecked();
  // 設定頁已經開著，作者這時才改
  author.bank = shared(2, "新");
  await page.getByRole("button", { name: "開始遊戲", exact: true }).click();
  await expect(page.getByText("新第 1 題")).toBeVisible();
  await expect.poll(() => author.plays).toEqual([{ id: "from-1", code: CODE }]);

  author.bank = shared(3, "更新");
  const asked = author.followed;
  await page.getByRole("button", { name: "設定", exact: true }).click();
  await expect(page.getByRole("button", { name: "繼續遊戲", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "繼續遊戲", exact: true }).click();
  expect(author.followed).toBe(asked);
  // 清單在別的地方換成新版了，這一局下一題還是原本那一份
  await page.evaluate((bank) => {
    const saved = JSON.parse(localStorage.getItem("question-banks")!);
    saved.state.banks[0].questions = bank.questions;
    localStorage.setItem("question-banks", JSON.stringify(saved));
  }, shared(3, "更新"));
  await page.reload();
  await expect(page.getByText("新第 1 題")).toBeVisible();
  await page.getByRole("button", { name: /否$/ }).click();
  await expect(page.getByText("新第 2 題")).toBeVisible();
  // 按「繼續遊戲」、重新整理接著玩，都不是新的一局
  expect(author.plays).toHaveLength(1);
  await page.goto("/my/banks");
  await expect(page.getByRole("button", { name: "查看自然太陽" })).toContainText("用過 1 次");
});

test("連不上時用上次那份開始", async ({ page }) => {
  const author = await fakeAuthor(page);
  await joinByLink(page);
  await openSetup(page, "/quiz/territory");
  await page.getByRole("radio", { name: /自然太陽/ }).click();
  author.down = true;
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  await expect(page.getByRole("button", { name: "藍隊準備好了", exact: true })).toBeVisible();
});

const own = { code: CODE, open: true, listed: true, reason: null as string | null, plays: 12_345 };
const closed = { ...own, open: false, reason: "private", plays: 0 };
async function fakeAccount(page: Page, banks: { id: string; title: string }[], sharing: { author: string; player: string; mine: object; banks: Record<string, typeof own> }) {
  const sent: { userId: string; bankId?: string; level?: string; author?: string }[] = [];
  const items = banks.map(({ id, title }) => ({ kind: "bank", id, updatedAt: 1, data: { id, title, questions: [1, 2, 3, 4, 5].map((n) => question(n, `題目 ${n}`)), off: [], updatedAt: 1 } }));
  await page.route("**/api/library", (route) => route.fulfill({ json: { user: { id: "u1", email: "teacher@example.com", name: "王大明", image: null }, items: route.request().postDataJSON().cursor ? [] : items, cursor: 1, more: false, rejected: [], sharing } }));
  await page.route("**/api/library/sharing", async (route) => {
    const body = route.request().postDataJSON() as (typeof sent)[number];
    sent.push(body);
    const bank = sharing.banks[body.bankId ?? ""];
    if (bank && body.level) Object.assign(bank, { open: body.level !== "private", listed: body.level === "public", reason: body.level === "private" ? "private" : null });
    if (body.author !== undefined) sharing.author = body.author;
    await route.fulfill({ json: sharing });
  });
  return sent;
}
/** 狀態選單：現在是什麼寫在按鈕上 */
const access = (page: Page, name: string, now: string) => page.getByRole("button", { name: `${name}：${now}`, exact: true });
const option = (page: Page, name: string) => page.getByRole("menuitemradio", { name });
const ask = (page: Page) => page.getByRole("dialog", { name: "要公開這份題庫嗎？" });

test("登入不問公開；左欄設定作者名稱，不能冒充官方", async ({ page }) => {
  const sent = await fakeAccount(page, [], { author: "", player: "", mine: {}, banks: {} });
  await page.goto("/my/banks?signed-in=1");
  // 按下鉛筆只是原地變成可以打字，左邊的「作者名稱」與下面幾行都不動
  const places = () => Promise.all(["作者名稱", "題庫數量"].map((text) => page.getByRole("main").getByText(text, { exact: true }).boundingBox()));
  const edit = page.getByRole("button", { name: "改作者名稱，現在是穿短褲的姚老師" });
  await expect(edit).toBeVisible();
  const before = await places();
  await edit.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const name = page.getByRole("textbox", { name: "作者名稱" });
  await expect(name).toBeFocused();
  expect(await places()).toEqual(before);
  await name.fill("<b>阿明");
  await expect(page.getByRole("button", { name: "儲存" })).toBeDisabled();
  await name.fill("教學箱子官方");
  await expect(page.getByText("這是網站的名字，請換一個。")).toBeVisible();
  await name.fill("阿明老師");
  await page.getByRole("button", { name: "儲存" }).click();
  await expect.poll(() => sent).toEqual([{ userId: "u1", author: "阿明老師" }]);
  await expect(page.getByRole("button", { name: "改作者名稱，現在是阿明老師" })).toBeVisible();
});

test("清單上選給誰用：公開先提醒個資，有連結的人直接改，收回要確認；分享視窗有代碼與連結", async ({ page }) => {
  const sent = await fakeAccount(page, [{ id: "b1", title: "我的自然" }, { id: "b2", title: "生字" }], { author: "", player: "u1.x", mine: { b1: 3 }, banks: { b1: { ...own }, b2: { ...closed } } });
  await page.goto("/my/banks?signed-in=1");
  const row = page.getByRole("listitem").filter({ hasText: "我的自然" });
  await expect(row).toContainText("用過 3 次");
  await expect(row).toContainText("1.2 萬");
  await expect(row.getByTitle("共玩過 12345 局")).toBeVisible();
  await row.getByRole("button", { name: "我的自然的 QR code 與連結" }).click();
  const card = page.getByRole("dialog", { name: "分享「我的自然」" });
  await expect(card).toContainText(`題庫代碼${CODE}`);
  await expect(card.getByLabel("分享連結")).toHaveValue(new RegExp(`/b/${CODE}$`));
  await expect(card).not.toContainText("王大明");
  await page.keyboard.press("Escape");

  await access(page, "我的自然", "公開").click();
  await option(page, "只有自己").click();
  const stop = page.getByRole("dialog", { name: "要改成只有自己嗎？" });
  await stop.getByRole("button", { name: "取消" }).click();
  expect(sent).toEqual([]);
  await access(page, "我的自然", "公開").click();
  await option(page, "只有自己").click();
  await stop.getByRole("button", { name: "只有自己" }).click();
  await expect(access(page, "我的自然", "只有自己")).toBeVisible();
  await expect(row.getByRole("button", { name: "我的自然的 QR code 與連結" })).toHaveCount(0);

  await access(page, "生字", "只有自己").click();
  await option(page, "有連結的人").click();
  await expect(access(page, "生字", "有連結的人")).toBeVisible();
  await access(page, "生字", "有連結的人").click();
  await option(page, "公開").click();
  await expect(ask(page)).toContainText("學生姓名");
  expect(sent).toHaveLength(2);
  await ask(page).getByRole("button", { name: "公開" }).click();
  await expect(access(page, "生字", "公開")).toBeVisible();
  expect(sent.map(({ bankId, level }) => [bankId, level])).toEqual([["b1", "private"], ["b2", "link"], ["b2", "public"]]);
});

test("編輯題庫裡選給誰用，按儲存才生效，先等改的內容存進帳號；不到 5 題不能公開", async ({ page }) => {
  const sent = await fakeAccount(page, [{ id: "b2", title: "生字" }], { author: "", player: "u1.x", mine: {}, banks: { b2: { ...closed } } });
  const order: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "POST") return;
    if (request.url().endsWith("/api/library/sharing")) order.push("公開");
    else if (request.url().endsWith("/api/library") && request.postData()?.includes("改過的名稱")) order.push("內容");
  });
  await page.goto("/my/banks?signed-in=1");
  const edit = page.getByRole("button", { name: "編輯生字" });
  await edit.hover();
  await page.getByRole("button", { name: "複製生字" }).hover();
  await expect(page.getByRole("tooltip", { name: "複製" })).toBeVisible();
  await edit.click();
  const editor = page.getByRole("dialog", { name: "編輯題庫" });
  await editor.getByRole("textbox", { name: /^題庫名稱/ }).fill("改過的名稱");
  await access(page, "給誰用", "只有自己").click();
  await option(page, "公開").click();
  await expect(ask(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(ask(page)).toHaveCount(0);
  await expect(editor).toBeVisible(); // 只關掉詢問，改到一半的還在
  await access(page, "給誰用", "只有自己").click();
  await option(page, "公開").click();
  await ask(page).getByRole("button", { name: "公開" }).click();
  expect(sent).toEqual([]);
  await editor.getByRole("button", { name: "儲存" }).click();
  await expect.poll(() => sent).toEqual([{ userId: "u1", bankId: "b2", level: "public" }]);
  expect(order).toEqual(["內容", "公開"]);

  await page.getByRole("button", { name: "新增題庫" }).click();
  const fresh = page.getByRole("dialog", { name: "新增題庫" });
  await fresh.getByRole("textbox", { name: /^題庫名稱/ }).fill("兩題");
  await fillFirst(fresh);
  await access(page, "給誰用", "只有自己").click();
  await expect(option(page, "公開")).toContainText("滿 5 題才能公開");
  await expect(option(page, "公開")).toBeDisabled();
  await option(page, "有連結的人").click();
  await fresh.getByRole("button", { name: "儲存" }).click();
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem("question-banks")!).state.banks[0].id as string);
  await expect.poll(() => sent.at(-1)).toEqual({ userId: "u1", bankId: id, level: "link" });
});

test("新增跟舊的同名：存成（1），舊的不動", async ({ page }) => {
  await fakeAccount(page, [{ id: "b1", title: "我的自然" }], { author: "", player: "u1.x", mine: {}, banks: { b1: { ...own } } });
  await page.goto("/my/banks?signed-in=1");
  await expect(page.getByRole("button", { name: "編輯我的自然" })).toBeVisible();
  await page.getByRole("button", { name: "新增題庫" }).click();
  const editor = page.getByRole("dialog", { name: "新增題庫" });
  await editor.getByRole("textbox", { name: /^題庫名稱/ }).fill("我的自然");
  await fillFirst(editor);
  await editor.getByRole("button", { name: "儲存" }).click();
  await expect(page.getByText("已經有同名的題庫，這份存成「我的自然（1）」")).toBeVisible();
  await expect(page.getByRole("button", { name: "編輯我的自然（1）" })).toContainText("1 題");
  await expect(page.getByRole("button", { name: "編輯我的自然", exact: true })).toContainText("5 題");
});

test("改別人正在用的題庫：儲存時問要不要更新；先不要的清單上有「更新公開內容」，沒改就不問", async ({ page }) => {
  const banks = { b1: { ...own, behind: false } };
  await fakeAccount(page, [{ id: "b1", title: "我的自然" }], { author: "", player: "u1.x", mine: {}, banks });
  const sent: { text: string; behind?: boolean }[] = [];
  // 伺服器照題庫上的記號，決定別人看到的是不是舊的
  await page.route("**/api/library", async (route) => {
    const { changes } = route.request().postDataJSON() as { changes: { kind: string; data: { behind?: boolean; questions: { text: string }[] } | null }[] };
    for (const { kind, data } of changes)
      if (kind === "bank" && data) {
        banks.b1.behind = !!data.behind;
        sent.push({ text: data.questions[0].text, behind: data.behind });
      }
    await route.fallback();
  });
  await page.goto("/my/banks?signed-in=1");
  const editor = page.getByRole("dialog", { name: "編輯題庫" });
  const sure = page.getByRole("dialog", { name: "要讓別人也看到新內容嗎？" });
  const save = editor.getByRole("button", { name: "儲存", exact: true });
  const text = editor.getByRole("textbox", { name: "第 1 題題目" });
  const update = page.getByRole("listitem").getByRole("button", { name: "更新公開內容" });
  const open = () => page.getByRole("button", { name: "編輯我的自然" }).click();
  await open();
  await save.click();
  await expect(editor).toHaveCount(0);

  await open();
  await text.fill("改過的題目");
  await save.click();
  await expect(sure).toContainText("這份題庫是公開的");
  await page.keyboard.press("Escape"); // 回去繼續改
  await expect(sure).toHaveCount(0);
  await expect(text).toHaveValue("改過的題目");
  await save.click();
  await sure.getByRole("button", { name: "先不要" }).click();
  await expect(editor).toHaveCount(0);
  await expect(update).toBeVisible();
  // 再打開看一眼、沒改就存：還是先不給別人看
  await open();
  await expect(text).toHaveValue("改過的題目");
  await save.click();
  await expect(editor).toHaveCount(0);
  await expect(update).toBeVisible();
  await update.click();
  await expect(page.getByText("別人看到的已經是新內容")).toBeVisible();
  await expect(update).toHaveCount(0);

  await open();
  await text.fill("再改一次");
  await save.click();
  await sure.getByRole("button", { name: "更新" }).click();
  await expect(editor).toHaveCount(0);
  await expect.poll(() => sent.at(-1)).toEqual({ text: "再改一次", behind: undefined });
  await expect(update).toHaveCount(0);
});

test("改了題目同時收回成只有自己：收回沒成功時，新題目也不會先給別人看", async ({ page }) => {
  const banks = { b1: { ...own, behind: false } };
  await fakeAccount(page, [{ id: "b1", title: "我的自然" }], { author: "", player: "u1.x", mine: {}, banks });
  const sent: { text: string; behind?: boolean }[] = [];
  page.on("request", (request) => {
    if (!request.url().endsWith("/api/library") || request.method() !== "POST") return;
    for (const { kind, data } of (request.postDataJSON() as { changes: { kind: string; data: { behind?: boolean; questions: { text: string }[] } | null }[] }).changes) if (kind === "bank" && data) sent.push({ text: data.questions[0].text, behind: data.behind });
  });
  await page.route("**/api/library/sharing", (route) => route.fulfill({ status: 429, json: {} }));
  await page.goto("/my/banks?signed-in=1");
  await page.getByRole("button", { name: "編輯我的自然" }).click();
  const editor = page.getByRole("dialog", { name: "編輯題庫" });
  await editor.getByRole("textbox", { name: "第 1 題題目" }).fill("還沒公開的題目");
  await access(page, "給誰用", "公開").click();
  await option(page, "只有自己").click();
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(page.getByText("改太多次了，請過一會兒再試")).toBeVisible();
  await expect.poll(() => sent, { timeout: 10_000 }).toEqual([{ text: "還沒公開的題目", behind: true }]);
});

test("編輯到一半跳出登入過期：滑鼠點得到上面的按鈕，編輯的內容還在", async ({ page }) => {
  await fakeAccount(page, [{ id: "b1", title: "我的自然" }], { author: "", player: "u1.x", mine: {}, banks: { b1: { ...closed } } });
  await page.goto("/my/banks?signed-in=1");
  await expect(page.getByText("已同步帳號")).toBeVisible();
  await page.getByRole("button", { name: "編輯我的自然" }).click();
  const editor = page.getByRole("dialog", { name: "編輯題庫" });
  await editor.getByRole("textbox", { name: "第 1 題題目" }).fill("改到一半");
  await page.route("**/api/library", (route) => route.fulfill({ status: 401, json: {} }));
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("class-rosters") ?? '{"state":{"rosters":[]},"version":0}');
    saved.state.rosters.push({ id: "x", title: "別的分頁加的", names: ["甲"], updatedAt: Date.now() });
    localStorage.setItem("class-rosters", JSON.stringify(saved));
    window.dispatchEvent(new StorageEvent("storage", { key: "class-rosters" }));
  });
  const expired = page.getByRole("dialog", { name: "登入過期了" });
  await expired.getByRole("button", { name: "先不同步，繼續使用" }).click({ timeout: 10_000 });
  await expect(expired).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "還沒儲存，要放棄嗎？" })).toHaveCount(0);
  await expect(editor.getByRole("textbox", { name: "第 1 題題目" })).toHaveValue("改到一半");
});

test("刪除題庫都先問，取消就不刪；別人正在用的說清楚會怎樣，刪了可以復原", async ({ page }) => {
  await fakeAccount(page, [{ id: "b1", title: "我的自然" }, { id: "b2", title: "生字" }], { author: "", player: "u1.x", mine: {}, banks: { b1: { ...own }, b2: { ...closed } } });
  await page.goto("/my/banks?signed-in=1");
  const row = page.getByRole("button", { name: "編輯我的自然" });
  await page.getByRole("button", { name: "刪除我的自然" }).click();
  const sure = page.getByRole("dialog", { name: "要刪除「我的自然」嗎？" });
  await expect(sure).toContainText("別人正在用這份題庫");
  await sure.getByRole("button", { name: "取消" }).click();
  await expect(row).toBeVisible();
  await page.getByRole("button", { name: "刪除我的自然" }).click();
  await sure.getByRole("button", { name: "刪除" }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button", { name: "刪除生字" }).click();
  await page.getByRole("dialog", { name: "要刪除「生字」嗎？" }).getByRole("button", { name: "刪除" }).click();
  await expect(page.getByRole("button", { name: "編輯生字" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "復原" }).first()).toBeVisible();
});
