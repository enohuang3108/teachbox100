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
  await page.getByRole("link", { name: "共享題庫" }).click();
  const find = page.getByRole("searchbox", { name: "找題庫或輸入題庫代碼" });
  await find.fill("AAAAAA");
  await expect(page.getByText(/^找不到這個代碼/)).toBeVisible();
  author.removed = true;
  await page.goto("/my/banks");
  await expect(page.getByText("「自然太陽」已下架，從你的題庫移除了")).toBeVisible();
  await expect(row).toHaveCount(0);
});

test("共享題庫的搜尋框直接打代碼或貼連結，找得到那一份並加入", async ({ page }) => {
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
  await page.getByRole("button", { name: "搜尋共享題庫" }).click();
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

const own = { code: CODE, open: true, reason: null as string | null, plays: 12_345 };
async function fakeAccount(page: Page, banks: { id: string; title: string }[], sharing: { author: string; byDefault: boolean | null; player: string; mine: object; banks: Record<string, typeof own> }) {
  const sent: { userId: string; open?: boolean; names?: string[]; author?: string; byDefault?: boolean }[] = [];
  const items = banks.map(({ id, title }) => ({ kind: "bank", id, updatedAt: 1, data: { id, title, questions: [1, 2, 3, 4, 5].map((n) => question(n, `題目 ${n}`)), off: [], updatedAt: 1 } }));
  const roster = { kind: "roster", id: "r1", updatedAt: 1, data: { id: "r1", title: "三年二班", names: ["王小明"], updatedAt: 1 } };
  await page.route("**/api/library", (route) => route.fulfill({ json: { user: { id: "u1", email: "teacher@example.com", name: "王大明", image: null }, items: route.request().postDataJSON().cursor ? [] : [...items, roster], cursor: 1, more: false, rejected: [], sharing } }));
  await page.route("**/api/library/sharing", async (route) => {
    const body = route.request().postDataJSON() as (typeof sent)[number] & { bankId?: string };
    sent.push(body);
    const bank = sharing.banks[body.bankId ?? ""];
    if (bank && body.open !== undefined) Object.assign(bank, { open: body.open, reason: body.open ? null : "private" });
    if (body.author !== undefined) sharing.author = body.author;
    if (body.byDefault !== undefined) sharing.byDefault = body.byDefault;
    await route.fulfill({ json: sharing });
  });
  return sent;
}

test("第一次登入先問要不要共享；回答之前什麼都不送", async ({ page }) => {
  const sent = await fakeAccount(page, [], { author: "", byDefault: null, player: "", mine: {}, banks: {} });
  await page.goto("/my/banks?signed-in=1");
  const ask = page.getByRole("dialog", { name: "讓其他老師也能用你的題庫？" });
  await expect(ask).toBeVisible();
  expect(sent).toEqual([]);
  await ask.getByRole("button", { name: "先不要" }).click();
  await expect.poll(() => sent).toEqual([{ userId: "u1", byDefault: false }]);
  // 不用先有共享的題庫，左欄就能設定作者
  await page.getByRole("button", { name: "改共享題庫作者，現在是穿短褲的姚老師" }).click();
  const name = page.getByRole("textbox", { name: "共享題庫作者" });
  await name.fill("<b>阿明");
  await expect(page.getByRole("button", { name: "儲存" })).toBeDisabled();
  await name.fill("TeachBox100");
  await expect(page.getByText("這是官方題庫的名字，請換一個。")).toBeVisible();
  await name.fill("阿明老師");
  await page.getByRole("button", { name: "儲存" }).click();
  await expect.poll(() => sent.at(-1)).toEqual({ userId: "u1", author: "阿明老師" });
  await expect(page.getByRole("button", { name: "改共享題庫作者，現在是阿明老師" })).toBeVisible();
});

test("清單上一下就能切換共享；有學生姓名要再確認一次；分享視窗拿代碼", async ({ page }) => {
  const sent = await fakeAccount(page, [{ id: "b1", title: "我的自然" }, { id: "b2", title: "王小明的生字" }], { author: "", byDefault: true, player: "u1.x", mine: { b1: 3 }, banks: { b1: { ...own }, b2: { ...own, open: false, reason: "names", plays: 0 } } });
  await page.goto("/my/banks?signed-in=1");
  const row = page.getByRole("listitem").filter({ hasText: "我的自然" });
  await expect(row).toContainText("用過 3 次");
  await expect(row).toContainText("1.2 萬");
  await expect(row.getByTitle("共玩過 12345 局")).toBeVisible();
  await row.getByRole("button", { name: "分享我的自然" }).click();
  const dialog = page.getByRole("dialog", { name: "分享「我的自然」" });
  await expect(dialog.getByLabel("代碼", { exact: true })).toHaveText(CODE);
  await expect(dialog).not.toContainText("王大明");
  await page.keyboard.press("Escape");

  await row.getByRole("switch", { name: "共享我的自然" }).click();
  await expect(row).toContainText("只有自己");
  await expect(row.getByRole("button", { name: "分享我的自然" })).toHaveCount(0);

  const other = page.getByRole("listitem").filter({ hasText: "王小明的生字" });
  await expect(other).toContainText("有學生姓名");
  await other.getByRole("switch").click();
  const warn = page.getByRole("dialog", { name: "題庫裡有學生姓名" });
  await expect(warn).toContainText("王小明");
  expect(sent).toHaveLength(1);
  await warn.getByRole("button", { name: "還是共享" }).click();
  await expect(other).toContainText("共享中");
  expect(sent).toEqual([{ userId: "u1", bankId: "b1", open: false }, { userId: "u1", bankId: "b2", open: true, names: ["王小明"] }]);
});

test("編輯題庫裡看得到代碼、能切換共享，按儲存才生效；新增的預設共享", async ({ page }) => {
  const sent = await fakeAccount(page, [{ id: "b1", title: "我的自然" }], { author: "", byDefault: true, player: "u1.x", mine: {}, banks: { b1: { ...own } } });
  await page.goto("/my/banks?signed-in=1");
  const editor = page.getByRole("dialog", { name: "編輯題庫" });
  const open = () => page.getByRole("button", { name: "編輯我的自然" }).click();
  await open();
  await expect(editor.getByRole("switch", { name: "共享" })).toBeChecked();
  await expect(editor.getByRole("button", { name: `複製代碼 ${CODE}` })).toBeVisible();
  await editor.getByRole("switch", { name: "共享" }).click();
  await expect(editor.getByRole("button", { name: /^複製代碼/ })).toHaveCount(0);
  await editor.getByRole("button", { name: "取消" }).click();
  expect(sent).toEqual([]);
  await open();
  await editor.getByRole("switch", { name: "共享" }).click();
  await editor.getByRole("button", { name: "儲存" }).click();
  await expect.poll(() => sent).toEqual([{ userId: "u1", bankId: "b1", open: false }]);
  await expect(page.getByRole("listitem").filter({ hasText: "我的自然" })).toContainText("只有自己");

  await page.getByRole("button", { name: "新增題庫" }).click();
  const fresh = page.getByRole("dialog", { name: "新增題庫" });
  await fresh.getByRole("textbox", { name: /^題庫名稱/ }).fill("不公開的");
  await fillFirst(fresh);
  // 不到 5 題不能共享，補到 5 題開關才打開、才按得動
  const toggle = fresh.getByRole("switch", { name: "共享" });
  await expect(toggle).toBeDisabled();
  await expect(toggle).not.toBeChecked();
  await expect(fresh.getByText("滿 5 題才能共享")).toBeVisible();
  for (let n = 2; n <= 5; n++) {
    await fresh.getByRole("button", { name: "新增題目", exact: true }).click();
    await fresh.getByRole("combobox", { name: `第 ${n} 題題型` }).selectOption("boolean");
    await fresh.getByRole("textbox", { name: `第 ${n} 題題目` }).fill(`題目 ${n}`);
  }
  await expect(toggle).toBeChecked();
  await toggle.click();
  await fresh.getByRole("button", { name: "儲存" }).click();
  // 上傳之前就記著只有自己，不會先公開再收回
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("question-banks")!).state.banks.find((b: { title: string }) => b.title === "不公開的").private)).toBe(true);
});

test("編輯時打開共享：有學生姓名先問，等改的內容存進帳號才公開", async ({ page }) => {
  const sent = await fakeAccount(page, [{ id: "b2", title: "王小明的生字" }], { author: "", byDefault: true, player: "u1.x", mine: {}, banks: { b2: { ...own, open: false, reason: "names", plays: 0 } } });
  const order: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "POST") return;
    if (request.url().endsWith("/api/library/sharing")) order.push("共享");
    else if (request.url().endsWith("/api/library") && request.postData()?.includes("改過的名稱")) order.push("內容");
  });
  await page.goto("/my/banks?signed-in=1");
  const edit = page.getByRole("button", { name: "編輯王小明的生字" });
  await edit.hover();
  await page.getByRole("button", { name: "複製王小明的生字" }).hover();
  await expect(page.getByRole("tooltip", { name: "複製" })).toBeVisible();
  await edit.click();
  const editor = page.getByRole("dialog", { name: "編輯題庫" });
  await editor.getByRole("textbox", { name: /^題庫名稱/ }).fill("王小明改過的名稱");
  await editor.getByRole("switch", { name: "共享" }).click();
  const ask = page.getByRole("dialog", { name: "題庫裡有學生姓名" });
  await expect(ask).toContainText("王小明");
  await page.keyboard.press("Escape");
  await expect(ask).toHaveCount(0);
  await expect(editor).toBeVisible(); // 只關掉詢問，改到一半的還在
  await expect(editor.getByRole("switch", { name: "共享" })).not.toBeChecked();
  await editor.getByRole("switch", { name: "共享" }).click();
  await ask.getByRole("button", { name: "還是共享" }).click();
  await editor.getByRole("button", { name: "儲存" }).click();
  await expect.poll(() => sent).toEqual([{ userId: "u1", bankId: "b2", open: true, names: ["王小明"] }]);
  expect(order).toEqual(["內容", "共享"]);
});

test("預設不共享時，新增一份跟共享中同名的：照畫面顯示的不共享", async ({ page }) => {
  await fakeAccount(page, [{ id: "b1", title: "我的自然" }], { author: "", byDefault: false, player: "u1.x", mine: {}, banks: { b1: { ...own } } });
  await page.goto("/my/banks?signed-in=1");
  await expect(page.getByRole("button", { name: "編輯我的自然" })).toBeVisible();
  await page.getByRole("button", { name: "新增題庫" }).click();
  const editor = page.getByRole("dialog", { name: "新增題庫" });
  await expect(editor.getByRole("switch", { name: "共享" })).not.toBeChecked();
  await editor.getByRole("textbox", { name: /^題庫名稱/ }).fill("我的自然");
  await fillFirst(editor);
  await editor.getByRole("button", { name: "儲存" }).click();
  await expect(editor).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("question-banks")!).state.banks.map((b: { id: string; private?: boolean }) => [b.id, b.private]))).toEqual([["b1", true]]);
});

test("改共享中的題庫，儲存前先提醒別的老師會拿到新的；沒改就不問", async ({ page }) => {
  await fakeAccount(page, [{ id: "b1", title: "我的自然" }], { author: "", byDefault: true, player: "u1.x", mine: {}, banks: { b1: { ...own } } });
  await page.goto("/my/banks?signed-in=1");
  const editor = page.getByRole("dialog", { name: "編輯題庫" });
  const ask = page.getByRole("dialog", { name: "這份題庫正在共享" });
  const save = editor.getByRole("button", { name: "儲存", exact: true });
  await page.getByRole("button", { name: "編輯我的自然" }).click();
  await save.click();
  await expect(editor).toHaveCount(0);

  await page.getByRole("button", { name: "編輯我的自然" }).click();
  await editor.getByRole("textbox", { name: "第 1 題題目" }).fill("改過的題目");
  await save.click();
  await ask.getByRole("button", { name: "繼續編輯" }).click();
  await expect(editor.getByRole("textbox", { name: "第 1 題題目" })).toHaveValue("改過的題目");
  await save.click();
  await ask.getByRole("button", { name: "儲存" }).click();
  await expect(editor).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("question-banks")!).state.banks[0].questions[0].text)).toBe("改過的題目");
});

test("預設不共享的老師，新增題庫時打開共享：存完真的共享", async ({ page }) => {
  const sent = await fakeAccount(page, [], { author: "", byDefault: false, player: "u1.x", mine: {}, banks: {} });
  await page.goto("/my/banks?signed-in=1");
  await page.getByRole("button", { name: "新增題庫" }).click();
  const editor = page.getByRole("dialog", { name: "新增題庫" });
  await editor.getByRole("textbox", { name: /^題庫名稱/ }).fill("要共享的");
  await fillFirst(editor);
  for (let n = 2; n <= 5; n++) {
    await editor.getByRole("button", { name: "新增題目", exact: true }).click();
    await editor.getByRole("combobox", { name: `第 ${n} 題題型` }).selectOption("boolean");
    await editor.getByRole("textbox", { name: `第 ${n} 題題目` }).fill(`題目 ${n}`);
  }
  await editor.getByRole("switch", { name: "共享" }).click();
  await editor.getByRole("button", { name: "儲存" }).click();
  const id = await page.evaluate(() => JSON.parse(localStorage.getItem("question-banks")!).state.banks[0].id as string);
  await expect.poll(() => sent).toEqual([{ userId: "u1", bankId: id, open: true, names: [] }]);
});
