import { expect, test, type Page } from "@playwright/test";
import { openSetup } from "./open-setup";
import { withoutScene } from "./without-webgl";

// 代碼、更新與次數限制的規則由單元測試保護；這裡用假的伺服器，只驗畫面接得起來
test.use({ serviceWorkers: "block" }); // 打包版的 service worker 會接手請求，page.route 攔不到

const CODE = "K7M3QP";
const question = (n: number, text: string) => ({ id: `q${n}`, type: "boolean", text, answer: "是", difficulty: "easy" });
const shared = (version: number, word: string) => ({ id: "from-1", code: CODE, version, title: "自然太陽", author: "阿明老師", questions: Array.from({ length: 8 }, (_, i) => question(i, `${word}第 ${i + 1} 題`)) });

/** 作者那一邊：改 bank 就是作者改了題目，null 是停止分享 */
async function fakeAuthor(page: Page) {
  const author = { bank: shared(1, "舊") as ReturnType<typeof shared> | null, down: false, looked: [] as string[], followed: 0 };
  await page.route("**/api/bank-codes", async (route) => {
    if (author.down) return route.abort();
    const body = route.request().postDataJSON() as { code?: string; banks?: { id: string; version: number }[] };
    if (body.code) author.looked.push(body.code);
    if (body.code) return author.bank && body.code === CODE ? route.fulfill({ json: author.bank }) : route.fulfill({ status: 404, json: {} });
    author.followed++;
    const [mine] = body.banks!;
    const answer = !author.bank ? { state: "closed" } : author.bank.version > mine.version ? { state: "new", bank: author.bank } : { state: "same", author: author.bank.author };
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

test("作者停止分享後留著最後一版，打錯代碼會說明", async ({ page }) => {
  const author = await fakeAuthor(page);
  await joinByLink(page);
  author.bank = null;
  await page.reload();
  const row = page.getByRole("button", { name: "查看自然太陽" });
  await expect(row).toContainText("已停止分享");
  await row.click();
  await expect(page.getByRole("dialog").getByText("舊第 1 題")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "用代碼加入" }).click();
  await page.getByRole("textbox", { name: "題庫代碼" }).fill("AAAAAA");
  await expect(page.getByText(/^找不到這個代碼/)).toBeVisible();
  await expect(page.getByRole("button", { name: "加入我的題庫" })).toBeDisabled();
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
  await page.getByRole("button", { name: "用代碼加入" }).click();
  await page.getByRole("textbox", { name: "題庫代碼" }).fill(CODE);
  await page.getByRole("button", { name: "加入我的題庫" }).click();
  await expect(page.getByRole("radio", { name: /自然太陽/ })).toBeChecked();
  // 設定頁已經開著，作者這時才改
  author.bank = shared(2, "新");
  await page.getByRole("button", { name: "開始遊戲", exact: true }).click();
  await expect(page.getByText("新第 1 題")).toBeVisible();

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

test("自己的題庫登入後就在分享中，可以關掉再打開、改作者名稱", async ({ page }) => {
  const sharing = { author: "", banks: { b1: { code: CODE, open: true } } };
  const bank = { id: "b1", title: "我的自然", questions: [question(1, "題目")], off: [], updatedAt: 1 };
  await page.route("**/api/library", (route) => route.fulfill({ json: { user: { id: "u1", email: "teacher@example.com", name: "王大明", image: null }, items: [{ kind: "bank", id: "b1", updatedAt: 1, data: bank }], cursor: 1, more: false, rejected: [], sharing } }));
  const sent: object[] = [];
  await page.route("**/api/library/sharing", async (route) => {
    const body = route.request().postDataJSON() as { open?: boolean; author?: string };
    sent.push(body);
    if (body.open !== undefined) sharing.banks.b1.open = body.open;
    if (body.author !== undefined) sharing.author = body.author;
    await route.fulfill({ json: sharing });
  });
  await page.goto("/my/banks?signed-in=1");
  const row = page.getByRole("button", { name: "編輯我的自然" });
  await expect(row).toContainText("分享中");
  await page.getByRole("button", { name: "分享我的自然" }).click();
  const dialog = page.getByRole("dialog", { name: "分享「我的自然」" });
  await expect(dialog.getByLabel("代碼", { exact: true })).toHaveText(CODE);
  await expect(dialog).not.toContainText("王大明");
  await dialog.getByLabel("對方看到的名字").fill("a@b.c");
  await expect(dialog.getByRole("button", { name: "儲存" })).toBeDisabled();
  await dialog.getByLabel("對方看到的名字").fill("阿明老師");
  await dialog.getByRole("button", { name: "儲存" }).click();
  await expect(dialog.getByRole("button", { name: "已存好" })).toBeVisible();
  await dialog.getByRole("switch", { name: "分享這份題庫" }).click();
  await expect(dialog.getByLabel("代碼", { exact: true })).toHaveCount(0);
  expect(sent).toEqual([{ userId: "u1", author: "阿明老師" }, { userId: "u1", bankId: "b1", open: false }]);
  await page.keyboard.press("Escape");
  await expect(row).toContainText("沒有分享");
});
