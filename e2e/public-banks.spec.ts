import { expect, test, type Page } from "@playwright/test";
import { searchFrom } from "../lib/library/public";
import { openSetup } from "./open-setup";

// 誰找得到、幾個人檢舉才隱藏、局數怎麼算由單元測試保護；這裡用假的伺服器，只驗畫面接得起來
test.use({ serviceWorkers: "block" }); // 打包版的 service worker 會接手請求，page.route 攔不到

const question = (n: number) => ({ id: `q${n}`, type: "boolean", text: `第 ${n} 題`, answer: "是", difficulty: "easy" });
const bank = (n: number, title: string, more = {}) => ({ id: `from-${n}`, code: `AAAAA${n}`, title, author: "阿明老師", grade: 3, subject: "自然", counts: { easy: 6, normal: 0, hard: 2 }, plays: 0, ...more });
const SUN = bank(2, "三年級自然", { plays: 120 });
const MOON = bank(3, "月亮", { grade: -1, subject: "未分類" });

async function fakeLibrary(page: Page) {
  const seen = { searches: [] as { query: string; grade: number | null; subject: string | null; official: boolean; sort: string; after: unknown }[], down: false, reports: [] as object[], from: [] as (number | undefined)[] };
  await page.route("**/api/public-banks?*", async (route) => {
    if (seen.down) return route.fulfill({ status: 503, json: {} });
    const search = searchFrom(new URL(route.request().url()).searchParams)!;
    seen.searches.push(search);
    const banks = search.query === "沒有" ? [] : search.official ? [bank(5, "108 課綱 3 年級自然", { author: "TeachBox100" })] : search.after ? [SUN, bank(4, "第二頁")] : [SUN, MOON];
    await route.fulfill({ json: { banks, next: search.query || search.after ? null : [0, 9] } });
  });
  await page.route("**/api/bank-codes", async (route) => {
    const body = route.request().postDataJSON() as { code?: string; from?: number; banks?: { id: string }[] };
    if (!body.code) return route.fulfill({ json: { banks: body.banks!.map(({ id }) => ({ id, state: "same", author: "阿明老師" })), next: body.banks!.length } });
    const big = body.code === "AAAAA5";
    const questions = Array.from({ length: big ? 65 : 8 }, (_, i) => question(i + 1));
    const whole = { id: big ? "from-5" : "from-2", code: body.code, version: 1, title: big ? "108 課綱 3 年級自然" : "三年級自然", author: big ? "TeachBox100" : "阿明老師", questions };
    seen.from.push(body.from);
    await route.fulfill({ json: body.from === undefined ? whole : { ...whole, questions: questions.slice(body.from, body.from + 30), total: questions.length } });
  });
  await page.route("**/api/public-banks/report", async (route) => {
    seen.reports.push(route.request().postDataJSON() as object);
    await route.fulfill({ json: { ok: true } });
  });
  return seen;
}
const card = (page: Page, title: string) => page.getByRole("main").getByRole("listitem").filter({ hasText: title });

test("從我的教材進公開題庫，預覽後加入；不登入也行，加過的按去玩用視窗選遊戲", async ({ page }) => {
  await fakeLibrary(page);
  await page.goto("/my/banks");
  await page.getByRole("link", { name: "公開題庫", exact: true }).click();
  await expect(page.getByRole("link", { name: "公開題庫", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(card(page, "三年級自然").getByTitle("共玩過 120 局")).toBeVisible();
  await expect(card(page, "月亮")).toContainText("未分類");
  await expect(card(page, "月亮").getByTitle(/共玩過/)).toHaveCount(0);

  await page.getByRole("button", { name: "預覽三年級自然" }).click();
  const viewer = page.getByRole("dialog", { name: "三年級自然" });
  await expect(viewer.getByRole("listitem")).toHaveCount(8);
  await expect(viewer.getByText("第 8 題")).toBeVisible();
  await viewer.getByRole("button", { name: "把三年級自然加入我的題庫" }).click();
  await expect(viewer.getByText("已加入")).toBeVisible();
  // 預覽裡與清單上的「去玩」都是開目錄，不離開這一頁
  const tools = page.getByRole("dialog", { name: "找教具" });
  for (const play of [viewer.getByRole("button", { name: "去玩三年級自然" }), card(page, "三年級自然").getByRole("button", { name: "去玩三年級自然" })]) {
    await play.click();
    await expect(tools.locator("li:not([inert])")).toHaveCount(24);
    await expect(page.getByRole("dialog")).toHaveCount(1);
    await expect(page).toHaveURL(/\/my\/shared/);
    await page.keyboard.press("Escape");
    await expect(tools).toHaveCount(0);
  }
  await expect(card(page, "三年級自然")).toContainText("已加入");
  await page.goto("/my/banks");
  await expect(page.getByRole("button", { name: "查看三年級自然" })).toContainText("來自阿明老師");
});

test("用關鍵字、年級、科目找，換排序，看更多不重複；找不到與連不上都有說明", async ({ page }) => {
  const seen = await fakeLibrary(page);
  await page.goto("/my/shared");
  await page.getByRole("button", { name: "看更多" }).click();
  await expect(card(page, "第二頁")).toBeVisible();
  await expect(card(page, "三年級自然")).toHaveCount(1);
  await page.getByRole("combobox", { name: "年級" }).selectOption("三年級");
  await page.getByRole("combobox", { name: "科目" }).selectOption("自然");
  await page.getByRole("button", { name: "最新" }).click();
  await expect.poll(() => seen.searches.at(-1)).toEqual({ query: "", grade: 3, subject: "自然", official: false, sort: "new", after: null });
  await page.getByRole("searchbox", { name: "找題庫或輸入題庫代碼" }).pressSequentially("沒有");
  await expect(page.getByText("沒有符合的題庫")).toBeVisible();
  // 打字停下來才找，不是每個字都找
  expect(seen.searches.filter((s) => s.query).map((s) => s.query)).toEqual(["沒有"]);
  seen.down = true;
  await page.getByRole("searchbox", { name: "找題庫或輸入題庫代碼" }).fill("太陽");
  await expect(page.getByText("現在連不上公開題庫。")).toBeVisible();
  seen.down = false;
  await page.getByRole("button", { name: "再試一次" }).click();
  await expect(card(page, "三年級自然")).toBeVisible();
});

test("108 課綱另外一類；預覽先拿 30 題，看到第 20 題左右才拿下一批，加入的是整份", async ({ page }) => {
  const seen = await fakeLibrary(page);
  await page.goto("/my/shared");
  await page.getByRole("button", { name: "108 課綱", exact: true }).click();
  await expect(card(page, "108 課綱 3 年級自然")).toBeVisible();
  await expect(card(page, "月亮")).toHaveCount(0);
  expect(seen.searches.at(-1)).toMatchObject({ official: true, sort: "grade" });
  await expect(page.getByRole("button", { name: "依年級" })).toHaveAttribute("aria-pressed", "true");
  // 看過的留著：切來切去不再問伺服器
  const asked = seen.searches.length;
  await page.getByRole("button", { name: "全部", exact: true }).click();
  await expect(card(page, "月亮")).toBeVisible();
  await page.getByRole("button", { name: "108 課綱", exact: true }).click();
  await expect(card(page, "108 課綱 3 年級自然")).toBeVisible();
  expect(seen.searches).toHaveLength(asked);

  await page.getByRole("button", { name: "預覽108 課綱 3 年級自然" }).click();
  const viewer = page.getByRole("dialog", { name: "108 課綱 3 年級自然" });
  await expect(viewer.getByText("第 30 題")).toBeAttached();
  await viewer.getByText("第 12 題").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300); // 等到確定沒有多拿
  expect(seen.from).toEqual([0]);
  await viewer.getByText("第 21 題").scrollIntoViewIfNeeded();
  await expect(viewer.getByText("第 60 題")).toBeAttached();
  expect(seen.from).toEqual([0, 30]);
  await viewer.getByText("第 60 題").scrollIntoViewIfNeeded();
  await expect(viewer.getByText("第 65 題")).toBeAttached();
  await expect(viewer.getByRole("listitem")).toHaveCount(65);
  expect(seen.from).toEqual([0, 30, 60]);

  await viewer.getByRole("button", { name: /加入我的題庫/ }).click();
  await expect(viewer.getByText("已加入")).toBeVisible();
  expect(seen.from.at(-1)).toBeUndefined();
});

test("遊戲設定裡直接找公開題庫：不離開設定頁，預覽關掉還在清單，加入就選好，加過的可以直接用", async ({ page }) => {
  await fakeLibrary(page);
  await openSetup(page, "/ultimate-password");
  const open = async () => {
    await page.getByRole("button", { name: "搜尋公開題庫" }).click();
  };
  await open();
  const finder = page.getByRole("dialog", { name: "公開題庫" });
  await expect(finder.getByRole("button", { name: "全部", exact: true })).toHaveAttribute("aria-pressed", "true");
  await finder.getByRole("button", { name: "預覽三年級自然" }).click();
  await expect(page.getByRole("dialog", { name: "三年級自然" }).getByText("第 8 題")).toBeVisible();
  await page.keyboard.press("Escape");
  await finder.getByRole("button", { name: "把三年級自然加入我的題庫" }).click();
  await expect(finder).toHaveCount(0);
  await expect(page).toHaveURL(/\/ultimate-password$/);
  await expect(page.getByRole("radio", { name: /三年級自然/ })).toBeChecked();
  // 換一個還沒選過題庫的遊戲：加過的不用再加
  await openSetup(page, "/quiz/morris");
  await open();
  await finder.getByRole("button", { name: "使用三年級自然" }).click();
  await expect(page.getByRole("radio", { name: /三年級自然/ })).toBeChecked();
});

test("檢舉要登入、選原因、寫哪裡有問題才送得出去", async ({ page }) => {
  const seen = await fakeLibrary(page);
  await page.goto("/my/shared");
  const open = async () => {
    await page.getByRole("button", { name: "預覽三年級自然" }).click();
    await page.getByRole("button", { name: "檢舉" }).click();
  };
  await open();
  const dialog = page.getByRole("dialog", { name: "檢舉「三年級自然」" });
  await expect(dialog.getByRole("button", { name: "登入 Google" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1); // 不能疊兩個視窗
  await page.evaluate(() => localStorage.setItem("library-sync", JSON.stringify({ state: { user: { id: "u1", email: "a@example.com", name: "甲", image: null } }, version: 0 })));
  await page.reload();
  await open();
  await expect(dialog.getByRole("button", { name: "送出檢舉" })).toBeDisabled();
  await dialog.getByRole("radio", { name: "出版社或別人的題目" }).click();
  await expect(dialog.getByRole("button", { name: "送出檢舉" })).toBeDisabled();
  await dialog.getByRole("textbox", { name: "哪裡有問題" }).fill("整份照抄課本");
  await dialog.getByRole("button", { name: "送出檢舉" }).click();
  await expect(page.getByText("收到檢舉了，謝謝")).toBeVisible();
  expect(seen.reports).toEqual([{ code: "AAAAA2", reason: "copyright", note: "整份照抄課本" }]);
});
