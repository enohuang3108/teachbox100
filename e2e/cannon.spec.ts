import { expect, test, type Page } from "@playwright/test";
import { openScene } from "./open-setup";

// 扣血、強化彈、冷卻、勝負都在 lib/cannon/game.test.ts；這裡只測畫面有沒有接上
const bank = (length: number) =>
  Array.from({ length }, (_, index) => ({
    id: `cannon-${index}`,
    type: "choice",
    text: `測試題目 ${index + 1}`,
    options: ["正確", "錯誤"],
    answer: "正確",
    explanation: `解析 ${index + 1}`,
    difficulty: "easy",
  }));

async function seed(page: Page, questions: number) {
  await page.addInitScript(
    ({ questions }) => {
      localStorage.setItem(
        "question-banks",
        JSON.stringify({
          state: { banks: [{ id: "cannon-bank", title: "砲台測試", questions, off: [], updatedAt: 1 }] },
          version: 0,
        }),
      );
      localStorage.setItem(
        "cannon-game",
        JSON.stringify({
          state: { bankId: "cannon-bank", cap: "hard", durability: 8, names: ["紅隊", "藍隊"], sound: false },
          version: 0,
        }),
      );
    },
    { questions: bank(questions) },
  );
  await openScene(page, "/quiz/cannon");
  // 確定 worker 真的畫了，不是退回沒有場景
  await expect.poll(() => page.evaluate(() => (window as { __engines?: Record<string, { drawn: boolean }> }).__engines?.cannon?.drawn ?? false)).toBe(true);
}

const tab = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
const pick = (page: Page, team: "紅隊" | "藍隊", choice: string) =>
  page.getByRole("button", { name: `${team}選 ${choice}`, exact: true }).click();

test("場景檔只到一半：地形先畫出來，城堡到了才補上", async ({ page }) => {
  // 白板的網路慢：檔案後半（城堡）卡住時，前半的地形也要看得到
  await page.addInitScript(() => {
    const half = `if(!self.__half){self.__half=1;const real=self.fetch;self.fetch=async(...a)=>{const res=await real(...a);if(!String(a[0]).includes("cannon.bin"))return res;
      const all=new Uint8Array(await res.arrayBuffer()),cut=Math.round(all.length*0.6);
      return new Response(new ReadableStream({start(c){c.enqueue(all.slice(0,cut));const go=new BroadcastChannel("rest");go.onmessage=()=>{c.enqueue(all.slice(cut));c.close()}}}))}}\n`;
    const NativeBlob = window.Blob;
    window.Blob = class extends NativeBlob { constructor(parts?: BlobPart[], options?: BlobPropertyBag) { super(options?.type?.includes("javascript") ? [half, ...(parts ?? [])] : parts, options); } };
  });
  type Engines = Window & { __engines?: Record<string, { drawn: boolean; complete: number | null }> };
  const engine = () => page.evaluate(() => { const e = (window as Engines).__engines?.cannon; return { drawn: !!e?.drawn, complete: !!e?.complete }; });
  await openScene(page, "/quiz/cannon");
  await expect.poll(engine, { timeout: 20_000 }).toEqual({ drawn: true, complete: false });
  await page.evaluate(() => new BroadcastChannel("rest").postMessage(1));
  await expect.poll(engine, { timeout: 20_000 }).toEqual({ drawn: true, complete: true });
});

test("選耐久、兩隊準備、作答扣愛心、結束看結果、再玩一次", async ({ page }) => {
  await seed(page, 12);
  await tab(page, "遊戲設定");
  await page.getByRole("radio", { name: "5", exact: true }).click();
  await page.getByRole("button", { name: "開始比賽", exact: true }).click();
  await page.getByRole("button", { name: "紅隊準備好了", exact: true }).click();
  await page.getByRole("button", { name: "藍隊準備好了", exact: true }).click();

  const controls = page.locator("#game-stage > header");
  await controls.getByRole("button", { name: "暫停", exact: true }).click();
  const countdown = page.locator('section[aria-label="兩隊的城堡"]').getByText(/^[1-3]$/);
  const remaining = await countdown.textContent();
  await page.waitForTimeout(1200);
  await expect(countdown).toHaveText(remaining!);
  await tab(page, "繼續遊戲");
  await expect(page.getByRole("button", { name: "紅隊選 正確", exact: true })).toBeEnabled({ timeout: 10_000 });

  // 按下還不算，滑出去放開就取消，在按鈕上放開才作答
  const red = page.getByRole("button", { name: "紅隊選 正確", exact: true });
  await red.hover();
  await page.mouse.down();
  await expect(red).toHaveAttribute("data-pressed");
  await expect(red).toBeEnabled();
  await page.mouse.move(2, 2);
  await page.mouse.up();
  await expect(red).toBeEnabled();
  await pick(page, "紅隊", "正確");
  // 砲彈落地才扣：CPU 模擬顯示卡時一秒只畫 8 格，遊戲跟著變慢，落地要 4 秒多，貼著預設的 5 秒
  await expect(page.getByRole("img", { name: "藍隊城堡耐久 4 / 5" })).toBeVisible({ timeout: 15_000 });
  await pick(page, "藍隊", "錯誤");
  await expect(page.locator('[data-cannon-lane="blue"]')).toContainText("砲台卡住了");
  await expect(page.getByRole("img", { name: "紅隊城堡耐久 5 / 5" })).toBeVisible();

  const exit = controls.getByRole("button", { name: "離開", exact: true });
  await exit.click();
  const confirmation = page.getByRole("dialog", { name: "要離開這一局嗎？" });
  await confirmation.getByRole("button", { name: "直接結算", exact: true }).click();
  await expect(page.locator('[data-quest-result="red"]')).toHaveText("紅隊 獲勝！");
  await page.getByRole("button", { name: "再玩一次", exact: true }).click();
  await expect(page.getByRole("img", { name: "藍隊城堡耐久 5 / 5" })).toBeVisible();

  await exit.click();
  await confirmation.getByRole("button", { name: "離開", exact: true }).click();
  await expect(page.getByRole("button", { name: "開始比賽", exact: true })).toBeVisible();
});

test("比賽中改設定：只改輔助接著玩，改規則要重新開始，反悔就回到原本那一局", async ({ page }) => {
  await seed(page, 12);
  await tab(page, "開始比賽");
  await tab(page, "紅隊準備好了");
  await tab(page, "藍隊準備好了");
  await expect(page.getByRole("button", { name: "紅隊選 正確", exact: true })).toBeEnabled({ timeout: 10_000 });
  await pick(page, "紅隊", "正確");
  const blue = page.getByRole("img", { name: /^藍隊城堡耐久/ });
  await expect(blue).toHaveAccessibleName("藍隊城堡耐久 7 / 8", { timeout: 15_000 });

  await tab(page, "設定");
  await tab(page, "輔助");
  await page.getByRole("switch", { name: "顯示注音" }).click();
  await tab(page, "繼續比賽");
  await expect(page.getByRole("dialog", { name: "城堡戰設定" })).toBeHidden();
  await expect(blue).toHaveAccessibleName("藍隊城堡耐久 7 / 8");

  await tab(page, "設定");
  await tab(page, "遊戲設定");
  await page.getByRole("radio", { name: "5", exact: true }).click();
  await tab(page, "不改了，繼續");
  await expect(blue).toHaveAccessibleName("藍隊城堡耐久 7 / 8");

  await tab(page, "設定");
  await tab(page, "遊戲設定");
  await expect(page.getByRole("radio", { name: "8", exact: true })).toBeChecked();
  await page.getByRole("radio", { name: "5", exact: true }).click();
  await page.getByRole("dialog", { name: "城堡戰設定" }).getByRole("button", { name: "重新開始", exact: true }).click();
  await expect(blue).toHaveAccessibleName("藍隊城堡耐久 5 / 5");
  await expect(page.getByRole("button", { name: "紅隊準備好了", exact: true })).toBeVisible();

  await tab(page, "紅隊準備好了");
  await page.locator("#game-stage > header").getByRole("button", { name: "重新開始", exact: true }).click();
  await page.getByRole("dialog", { name: "要重新開始嗎？" }).getByRole("button", { name: "重新開始", exact: true }).click();
  await expect(page.getByRole("button", { name: "紅隊準備好了", exact: true })).toBeEnabled();
});

test("開砲聲在倒數時就先抓好，第一砲不會晚響", async ({ page }) => {
  const sounds: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/sounds/")) sounds.push(new URL(request.url()).pathname); });
  await seed(page, 12);
  await tab(page, "開始比賽");
  await page.locator("#game-stage > header").getByRole("button", { name: "聲音設定", exact: true }).click();
  await tab(page, "開啟音效");
  await page.keyboard.press("Escape");
  // 背景音樂按開始就會抓，這裡只看砲聲
  expect(sounds.filter((path) => /cannon|castle/.test(path))).toEqual([]);
  await tab(page, "紅隊準備好了");
  await tab(page, "藍隊準備好了");
  await expect.poll(() => sounds).toEqual(expect.arrayContaining(["/sounds/cannon.mp3", "/sounds/castle-hit.mp3"]));
  // 還沒有人作答
  await expect(page.getByRole("img", { name: "藍隊城堡耐久 8 / 8" })).toBeVisible();
});

// 引擎檔抓不到有兩種時機：點之前就失敗了、點進來之後才失敗。抽籤頁接畫布的方式不同，各測一頁
for (const [path, key, late] of [["/quiz/cannon", "cannon", false], ["/quiz/cannon", "cannon", true], ["/draw/gacha", "draw", false], ["/draw/gacha", "draw", true]] as const) {
  test(`滑過 ${path} 的連結時引擎沒抓到（${late ? "點進來之後才失敗" : "點之前就失敗"}），點進來照樣有 3D`, async ({ page }) => {
    await page.route(`**/launcher/${key}-worker.*`, async (route) => {
      if (late) await new Promise((done) => setTimeout(done, 2500));
      await route.fulfill({ status: 404 });
    });
    const failed = page.waitForEvent("console", (message) => message.text().includes(`${key}（自己的引擎）沒有啟動`));
    const engine = () => page.evaluate((k) => {
      const state = (window as { __engines?: Record<string, { drawn: boolean; complete: number | null; canvas: HTMLCanvasElement | null }> }).__engines?.[k];
      return state ? { opened: true, ready: state.drawn && state.complete !== null && !!state.canvas?.isConnected } : { opened: false, ready: false };
    }, key);
    await page.goto("/");
    const link = page.locator(`a[href="${path}"]`).first();
    await expect(async () => {
      await link.dispatchEvent("pointerover");
      expect((await engine()).opened).toBe(true);
    }).toPass({ timeout: 20_000 });
    if (!late) await failed;
    await link.dispatchEvent("click");
    await page.waitForURL(`**${path}`);
    await failed;
    await expect.poll(async () => (await engine()).ready, { timeout: 15_000 }).toBe(true);
  });
}
