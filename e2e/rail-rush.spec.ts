import { expect, test, type Page } from "@playwright/test";
import { openScene } from "./open-setup";
import { DEFAULT_QUESTIONS } from "../lib/questions/default-questions";

const RAIL_PATH = "/rail-rush";

// 朗讀完才能作答，測試環境沒有聲音可等
test.beforeEach(({ page }) => page.addInitScript(() => Object.defineProperty(window, "speechSynthesis", { value: undefined })));

/** 推時間直到畫面換過去。3D 畫得慢時計時器可能還沒排上，第一次會推空，沒換就再推一次 */
const advance = (page: Page, ms: number, changed: (timeout: number) => Promise<void>) =>
  expect(async () => {
    await page.clock.fastForward(ms);
    await changed(3000);
  }).toPass();

/** 看畫面上的題目，故意答對或答錯，再等回饋播完 */
async function answer(page: Page, correct: boolean) {
  const card = page.getByRole("dialog", { name: "全班題目" });
  const text = await card.locator(".zhuyin-text").first().textContent();
  const question = DEFAULT_QUESTIONS.find((q) => q.text === text)!;
  const options = question.type === "boolean" ? ["是", "否"] : question.options!;
  const pick = options.find((option) => (option === question.answer) === correct)!;
  await card.getByRole("button", { name: `全班選 ${pick}`, exact: true }).click();
  await expect(card.getByText(correct ? "答對了！" : "答錯了，再點一次換一題")).toBeVisible();
  await advance(page, 3000, (timeout) => expect(card).toHaveCount(0, { timeout }));
}

const tab = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const setup = async (page: Page) => {
  await openScene(page, RAIL_PATH);
  // 要真的畫出 3D，不能悄悄落到沒有場景的退路
  await expect.poll(() => page.evaluate(() => (window as { __engines?: Record<string, { drawn: boolean }> }).__engines?.["rail-rush"]?.drawn ?? false)).toBe(true);
  await tab(page, "遊戲設定");
};
const speed = (page: Page, name: RegExp) => page.getByRole("radiogroup", { name: "火車速度" }).getByRole("radio", { name });
const wood = (page: Page, count: number) => page.getByRole("img", { name: `木頭 ${count}`, exact: true });

/** 地圖比螢幕大，挑一個整格都在畫面內、中心點真的點得到的格子；只露一半的，Playwright 會改點露出來的部分，點到頂列 */
async function reachable(page: Page, kind: "tree" | "open") {
  const label = await page.locator(`[data-cell="${kind}"]`).evaluateAll((cells) =>
    cells
      .find((cell) => {
        const box = cell.getBoundingClientRect();
        if (box.x < 0 || box.y < 0 || box.right > innerWidth || box.bottom > innerHeight) return false;
        return cell.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      })
      ?.getAttribute("aria-label"),
  );
  return page.getByRole("button", { name: label!, exact: true });
}

test("答對才拆樹拿木頭、答錯沒有處罰、鋪軌花木頭、拆鐵軌要確認，沒鋪到車站就失敗，再玩一次換新局", async ({ page }) => {
  test.slow(); // 3D 場景在 headless 沒有 GPU，一局跑到底要十幾秒，平行跑會超過 30 秒
  await page.clock.install();
  await setup(page);
  // 時間停住、只由測試推進；不然 3D 畫得慢時，火車會自己先開走
  await page.clock.pauseAt(Date.now() + 60_000);
  // 設定頁已經看過場景，按開始直接倒數，不再停準備畫面
  // 砍樹聲一開始就先抓好，第一次拆才不會晚響
  const chop = page.waitForRequest(/\/sounds\/chop\.mp3/);
  await tab(page, "開始遊戲");
  await chop;

  // 倒數 3、2、1 之後才能點
  const board = page.locator("[data-rail-board]");
  await expect(board.getByText("3", { exact: true })).toBeVisible();
  for (const next of ["2", "1", "火車 20 秒後出發"])
    await advance(page, 1000, (timeout) => expect(board.getByText(next, { exact: true })).toBeVisible({ timeout }));
  await expect(wood(page, 3)).toBeVisible();

  // 題目開著火車照樣倒數；答錯樹還在，換一題答對才拆掉
  const tree = await reachable(page, "tree");
  await tree.click();
  await advance(page, 1000, (timeout) => expect(board.getByText("火車 19 秒後出發")).toBeVisible({ timeout }));
  // 題目右上角的樹：短題目壓在紅線正中央，長題目往上讓，不蓋到字
  const card = page.getByRole("dialog", { name: "全班題目" });
  const [short, long] = await card.evaluate(async (el) => {
    const text = el.querySelector(".zhuyin-text")!;
    const art = el.querySelector("img")!;
    const original = text.textContent;
    const measure = async (value: string) => {
      text.textContent = value;
      // ResizeObserver 在下一次排版後才跑，跑完 React 還要再畫一次；機器忙時兩次不夠，量到的是還沒讓位的樣子
      for (let i = 0; i < 6; i++)
        await new Promise<void>((resolve) => new ResizeObserver((_, observer) => (observer.disconnect(), resolve())).observe(el));
      const range = document.createRange();
      range.selectNodeContents(text);
      const box = art.getBoundingClientRect();
      return { lift: el.getBoundingClientRect().top - (box.top + box.height / 2), gap: range.getBoundingClientRect().top - box.bottom };
    };
    const results = [await measure("天空"), await measure("長題目".repeat(40))];
    text.textContent = original;
    return results;
  });
  expect(Math.abs(short.lift)).toBeLessThan(8);
  expect(long.gap).toBeGreaterThanOrEqual(0);
  await answer(page, false);
  await expect(wood(page, 3)).toBeVisible();
  await tree.click();
  await answer(page, true);
  await expect(tree).toHaveCount(0);
  await expect(wood(page, 7)).toBeVisible();
  await (await reachable(page, "open")).click();
  await expect(wood(page, 6)).toBeVisible();

  // 鋪錯點那段鐵軌、再按垃圾桶才拆，材料不退；剛鋪好那一下按不到，連點「＋」不會跳出確認
  const pull = page.getByRole("button", { name: "拆掉最後一段鐵軌" });
  const sure = page.getByRole("button", { name: "拆掉", exact: true });
  await expect(pull).toBeDisabled();
  await advance(page, 700, (timeout) => expect(pull).toBeEnabled({ timeout }));
  await pull.click();
  await page.getByRole("button", { name: "不拆" }).click();
  await expect(sure).toHaveCount(0);
  await expect(pull).toBeVisible();
  await pull.click();
  await advance(page, 4000, (timeout) => expect(sure).toHaveCount(0, { timeout }));
  await pull.click();
  await sure.click();
  await expect(pull).toHaveCount(0);
  await expect(wood(page, 6)).toBeVisible();

  // 每一拍一個 timer，一拍一拍推讓 React 排下一拍
  const result = page.locator("[data-quest-result]");
  const map = page.getByRole("group", { name: "地圖" });
  // 不能數固定次數：電腦忙時 React 還沒排好下一拍，那次快轉就白推了
  await expect(async () => {
    if (await map.isVisible()) await page.clock.fastForward(8000);
    await expect(map).toBeHidden({ timeout: 50 });
  }).toPass({ intervals: [0], timeout: 30_000 });
  // 先播出事的運鏡，播完才顯示結果
  await expect(map).toBeHidden();
  await page.clock.fastForward(3000);
  await expect(result).toHaveCount(0);
  await page.clock.fastForward(3000);
  await expect(result).toHaveText("闖關失敗");

  await page.getByRole("button", { name: "再玩一次" }).click();
  await expect(result).toHaveCount(0);
  // 再玩一次換新地圖，先停在準備畫面，按開始才動
  await page.clock.fastForward(5000);
  await expect(wood(page, 3)).toBeHidden();
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await expect(wood(page, 3)).toBeVisible();
});

test("問要不要拆鐵軌時，先收起材料提示，不疊在按鈕上", async ({ page }) => {
  test.slow();
  await page.clock.install();
  await setup(page);
  await page.clock.pauseAt(Date.now() + 60_000);
  await tab(page, "開始遊戲");
  const board = page.locator("[data-rail-board]");
  await expect(board.getByText("3", { exact: true })).toBeVisible();
  for (const next of ["2", "1", "火車 20 秒後出發"])
    await advance(page, 1000, (timeout) => expect(board.getByText(next, { exact: true })).toBeVisible({ timeout }));
  const hint = page.locator("[data-hint]");
  await expect(hint).toBeVisible();

  await (await reachable(page, "open")).click();
  const pull = page.getByRole("button", { name: "拆掉最後一段鐵軌" });
  await advance(page, 700, (timeout) => expect(pull).toBeEnabled({ timeout }));
  await expect(hint).toBeVisible();
  await pull.click();
  await expect(page.getByRole("button", { name: "不拆" })).toBeVisible();
  await expect(hint).toBeHidden();
});

test("遊戲中改設定：只改輔助接著玩，改車速要重新開始，反悔就回到原本那一局", async ({ page }) => {
  test.slow();
  await setup(page);
  await tab(page, "開始遊戲");
  const hold = page.getByText(/火車 \d+ 秒後出發/);
  await expect(hold).toBeVisible({ timeout: 10_000 });
  const cells = () => page.locator("[data-cell]").evaluateAll((all) => all.map((cell) => cell.getAttribute("aria-label")).join());
  const map = await cells();

  // 設定開著火車停住
  await tab(page, "設定");
  const left = await hold.textContent();
  await tab(page, "輔助");
  await page.getByRole("switch", { name: "顯示注音" }).click();
  await page.waitForTimeout(2000);
  await expect(hold).toHaveText(left!);
  await tab(page, "繼續遊戲");
  expect(await cells()).toBe(map);

  await tab(page, "設定");
  await tab(page, "遊戲設定");
  await speed(page, /簡單/).click();
  await tab(page, "不改了，繼續");
  await expect(wood(page, 3)).toBeVisible();
  expect(await cells()).toBe(map);

  await tab(page, "設定");
  await tab(page, "遊戲設定");
  await speed(page, /簡單/).click();
  await page.getByRole("dialog").getByRole("button", { name: "重新開始", exact: true }).click();
  await expect(hold).toBeVisible({ timeout: 10_000 });
  expect(await cells()).not.toBe(map);
});

test("遊玩時右側圓鈕依序排列，暫停倒數、確認後才換地圖或離開", async ({ page }) => {
  await setup(page);
  await tab(page, "開始遊戲");
  // 設定卡退場時還在，裡面也有一顆「說明」
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const names = ["全螢幕", "說明", "聲音設定", "設定", "重新開始", "暫停"];
  const controls = names.map((name) => page.getByRole("button", { name, exact: true }));
  await expect(controls.at(-1)!).toBeVisible();
  const right = await Promise.all(controls.map((control) => control.boundingBox()));
  const exit = page.getByRole("button", { name: "離開", exact: true });
  const left = (await exit.boundingBox())!;
  for (const [index, box] of right.entries()) {
    expect(box!.x).toBeGreaterThan(left.x + left.width);
    expect(box!.width).toBe(box!.height);
    expect(box!.x).toBe(right[0]!.x);
    if (index > 0) expect(box!.y).toBeGreaterThan(right[index - 1]!.y);
  }

  const hold = page.getByText(/火車 \d+ 秒後出發/);
  await expect(hold).toBeVisible({ timeout: 10_000 });
  await tab(page, "暫停");
  const remaining = await hold.textContent();
  await page.waitForTimeout(1200);
  await expect(hold).toHaveText(remaining!);
  await tab(page, "繼續遊戲");

  await tab(page, "重新開始");
  const restart = page.getByRole("dialog", { name: "要重新開始嗎？" });
  await restart.getByRole("button", { name: "繼續玩" }).click();
  await expect(hold).toBeVisible();
  await tab(page, "重新開始");
  await restart.getByRole("button", { name: "重新開始" }).click();
  await expect(page.getByRole("button", { name: "開始", exact: true })).toBeVisible();

  await exit.click();
  const leave = page.getByRole("dialog", { name: "要離開這一局嗎？" });
  await leave.getByRole("button", { name: "離開" }).click();
  await expect(page.getByRole("button", { name: "開始遊戲", exact: true })).toBeVisible();
  await expect(exit).toBeHidden();
});

test("拿不到 OffscreenCanvas（舊瀏覽器）：沒有場景，格子按鈕照樣能鋪軌、離開", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.addInitScript(() => {
    delete (window as { OffscreenCanvas?: unknown }).OffscreenCanvas;
    delete (HTMLCanvasElement.prototype as { transferControlToOffscreen?: unknown }).transferControlToOffscreen;
  });
  await openScene(page, RAIL_PATH);
  await tab(page, "開始遊戲");
  await expect(page.getByText(/火車 \d+ 秒後出發/)).toBeVisible({ timeout: 10_000 });
  await tab(page, "暫停");
  await tab(page, "繼續遊戲");
  await (await reachable(page, "open")).click();
  await expect(wood(page, 2)).toBeVisible();
  await tab(page, "離開");
  await page.getByRole("dialog", { name: "要離開這一局嗎？" }).getByRole("button", { name: "離開" }).click();
  await expect(page.getByRole("button", { name: "開始遊戲", exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("自己引擎的版本：React 接手時鏡頭不跳（還沒量到設定卡之前，不把 0 的四邊送給 worker）", async ({ page }) => {
  await page.addInitScript(() => {
    const sent: number[] = ((window as { __insets?: number[] }).__insets = []);
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, message: { type?: string; insets?: { right: number } }, ...rest: unknown[]) {
      if (message?.type === "resize" && message.insets) sent.push(message.insets.right);
      return Reflect.apply(post, this, [message, ...rest]);
    } as typeof post;
  });
  await setup(page);
  const sent = await page.evaluate(() => (window as { __insets?: number[] }).__insets!);
  expect(sent.length).toBeGreaterThan(0);
  expect(Math.min(...sent)).toBeGreaterThan(300);
});

test("平板慢：程式載好之前就打好名字，載好之後名字還在、可以按加入", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/_next/static/chunks/**/*.js*", async (route) => {
    await held;
    await route.continue();
  });
  await page.goto(`${RAIL_PATH}/join#ABCD`, { waitUntil: "commit" });
  await page.getByRole("textbox", { name: "你的名字" }).fill("小明");
  release();
  await expect(page.getByRole("textbox", { name: "房號" })).toHaveValue("ABCD");
  await expect(page.getByRole("textbox", { name: "你的名字" })).toHaveValue("小明");
  await expect(page.getByRole("button", { name: "加入" })).toBeEnabled();
});
