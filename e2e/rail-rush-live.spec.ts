import { expect, test, type Page } from "@playwright/test";
import { RELAYS } from "../lib/live-room";
import { DEFAULT_QUESTIONS } from "../lib/questions/default-questions";

/** 真實 WebRTC：老師開房、三台平板加入一起玩。手動 LIVE_WEBRTC=1 才跑，要連得到公開的 nostr relay。 */
test.skip(!process.env.LIVE_WEBRTC, "requires public Nostr relays and WebRTC");

const SHOTS = process.env.RAIL_SHOTS;
const shot = (page: Page, name: string) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }) : undefined);
const card = (page: Page) => page.getByRole("region", { name: "我的題目" });

/** 畫面上整格看得到、沒被擋住、沒人在做的一格 */
const reachable = (page: Page, kind: "tree" | "rock" | "open") =>
  page.locator(`[data-cell="${kind}"]:not(:disabled)`).evaluateAll((cells) =>
    cells
      .find((cell) => {
        const box = cell.getBoundingClientRect();
        if (box.x < 0 || box.y < 80 || box.right > innerWidth || box.bottom > innerHeight) return false;
        return cell.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      })
      ?.getAttribute("aria-label"),
  );
const cell = (page: Page, label: string) => page.locator(`[aria-label^="${label}"]`);

async function answer(page: Page, correct: boolean) {
  const text = await card(page).locator(".zhuyin-text").first().textContent();
  const question = DEFAULT_QUESTIONS.find((q) => q.text === text)!;
  const options = question.type === "boolean" ? ["是", "否"] : question.options!;
  await card(page).getByRole("button", { name: options.find((option) => (option === question.answer) === correct)!, exact: true }).click();
  await expect(card(page).getByText(correct ? "答對了！" : "答錯了，再點一次換一題")).toBeVisible();
  await expect(card(page)).toHaveCount(0);
}

test("live: 三台平板一起玩：同一格只有一個人做、別人看得到、答對拿材料、鋪軌大家都看到，大螢幕不出現題目", async ({ browser }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  const open = async (viewport: { width: number; height: number }) => {
    const page = await (await browser.newContext({ viewport })).newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => {
      const made: RTCPeerConnection[] = ((window as unknown as { __pcs: RTCPeerConnection[] }).__pcs = []);
      const Native = RTCPeerConnection;
      window.RTCPeerConnection = class extends Native {
        constructor(config?: RTCConfiguration) { super(config); made.push(this); }
      };
    });
    return page;
  };
  const teacher = await open({ width: 1280, height: 720 });
  await teacher.goto("/rail-rush");
  await teacher.getByRole("button", { name: "遊戲設定", exact: true }).click();
  await teacher.getByRole("radio", { name: /多人/ }).click();
  await teacher.getByRole("button", { name: "讓學生加入", exact: true }).click();
  const qr = teacher.locator('img[alt^="加入全線通車的 QR code，房號 "]');
  await expect(qr).toBeVisible({ timeout: 20_000 });
  const code = (await qr.getAttribute("alt"))!.match(/房號 (\w{6})$/)![1];

  const scanned = new URL((await qr.getAttribute("data-join-url"))!).hash;
  expect(scanned).toMatch(new RegExp(`^#${code}\\.[0-9a-f]{32}$`));

  // 小明掃 QR，其他人自己打房號
  const students = await Promise.all(["小明", "小華", "小美"].map(async (name) => {
    const page = await open({ width: 1024, height: 768 });
    await page.goto(`/rail-rush/join${name === "小明" ? scanned : `#${code}`}`);
    await expect(page.getByRole("textbox", { name: "房號" })).toHaveValue(code);
    await page.getByRole("textbox", { name: "你的名字" }).fill(name);
    await page.getByRole("button", { name: "加入" }).click();
    await expect(page.getByText(`${name}，已經加入了`)).toBeVisible({ timeout: 30_000 });
    return page;
  }));
  const [a, b, c] = students;
  await expect(teacher.getByText("已加入 3 人", { exact: true })).toBeVisible();
  await shot(teacher, "lobby");
  await shot(a, "joined");
  await teacher.getByRole("button", { name: "開始遊戲", exact: true }).click();
  for (const page of students) await expect(page.getByText(/火車 \d+ 秒後出發/)).toBeVisible({ timeout: 15_000 });

  // 平板之間不互連：每台只有跟老師的那一條
  const links = (page: Page) => page.evaluate(() => (window as unknown as { __pcs: RTCPeerConnection[] }).__pcs.filter((pc) => pc.connectionState === "connected").length);
  expect(await links(teacher)).toBe(3);
  for (const page of students) expect(await links(page)).toBe(1);

  // 兩個人同時點同一格，只有一個拿到題目
  await a.waitForTimeout(3000);
  const tree = (await reachable(a, "tree"))!;
  await Promise.all([cell(a, tree).click(), cell(b, tree).click()]);
  await expect.poll(async () => (await card(a).count()) + (await card(b).count())).toBe(1);
  await a.waitForTimeout(600);
  expect((await card(a).count()) + (await card(b).count())).toBe(1);
  const [winner, loser] = (await card(a).count()) ? [a, b] : [b, a];
  await expect(cell(loser, tree)).toBeDisabled();
  await expect(cell(c, tree)).toBeDisabled();

  const another = (await reachable(c, "tree"))!;
  await cell(c, another).click();
  await expect(card(c)).toBeVisible();
  await a.waitForTimeout(500);
  await Promise.all([shot(teacher, "board"), shot(winner, "asked"), shot(loser, "watching")]);
  await expect(teacher.getByRole("region", { name: /題目/ })).toHaveCount(0);
  await expect(teacher.locator("[data-cell]")).toHaveCount(0);

  // 答錯放開、答對清掉並拿到材料
  await answer(winner, false);
  await expect(cell(loser, tree)).toBeEnabled();
  await answer(c, true);
  await expect(cell(a, another)).toHaveCount(0);
  for (const page of [teacher, ...students]) await expect(page.getByRole("img", { name: "木頭 4", exact: true })).toBeVisible();
  await shot(teacher, "materials");

  // 誰都能鋪，第 1 關一段花 1 木頭
  await b.getByRole("button", { name: "回到軌道盡頭" }).click();
  await b.waitForTimeout(500);
  await cell(b, (await reachable(b, "open"))!).click();
  for (const page of [teacher, ...students]) {
    await expect(page.getByRole("img", { name: "木頭 3", exact: true })).toBeVisible();
  }

  // 別人鋪的也能拆，材料不退
  await shot(teacher, "laid");
  await shot(b, "laid-tablet");
  await c.getByRole("button", { name: "回到軌道盡頭" }).click();
  await c.waitForTimeout(500);
  await c.locator('[data-cell="pull"]').click();
  await c.getByRole("button", { name: "拆掉", exact: true }).click();
  for (const page of students) await expect(page.locator('[data-cell="pull"]')).toHaveCount(0);
  for (const page of [teacher, ...students]) await expect(page.getByRole("img", { name: "木頭 3", exact: true })).toBeVisible();

  // 拖地圖不會點到東西
  await a.mouse.move(500, 400);
  await a.mouse.down();
  await a.mouse.move(300, 300, { steps: 6 });
  await a.mouse.up();
  await a.waitForTimeout(400);
  await expect(card(a)).toHaveCount(0);
  await shot(a, "dragged");

  // 大螢幕外圍的樹石也能做：拖到最右下，點最外圈的一格，題目不蓋住它
  for (let i = 0; i < 4; i++) {
    await a.mouse.move(900, 650);
    await a.mouse.down();
    await a.mouse.move(100, 200, { steps: 6 });
    await a.mouse.up();
  }
  await a.waitForTimeout(400);
  // 第 19 列起一定在大螢幕外；挑沒被按鈕或標籤蓋住的
  const far = await a.locator('[data-cell="tree"]:not(:disabled), [data-cell="rock"]:not(:disabled)').evaluateAll((cells) =>
    cells
      .filter((el) => Number(el.getAttribute("aria-label")!.match(/第 (\d+) 列/)![1]) >= 19)
      .find((el) => {
        const box = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      })
      ?.getAttribute("aria-label"),
  );
  expect(far).toBeTruthy();
  await cell(a, far!).click({ timeout: 5000 });
  await expect(card(a)).toBeVisible();
  await a.waitForTimeout(600);
  await shot(a, "outer");
  const [spot, asked] = [(await cell(a, far!).boundingBox())!, (await card(a).boundingBox())!];
  expect(spot.y + spot.height / 2).toBeLessThan(asked.y);
  await answer(a, true);
  await expect(cell(b, far!)).toHaveCount(0);

  // 做到一半斷線：那一格放開，重新加入還是原本的顏色
  const again = (await reachable(a, "tree"))!;
  await cell(a, again).click();
  await expect(card(a)).toBeVisible();
  await expect(cell(b, again)).toBeDisabled();
  a.on("dialog", (dialog) => dialog.accept());
  await a.reload();
  await expect(cell(b, again)).toBeEnabled({ timeout: 20_000 });
  await expect(a.getByText("我的顏色")).toBeVisible({ timeout: 25_000 });
  await expect(teacher.getByText("沒有學生連線，火車先停著等")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("live: 知道房號的人假冒不了老師：平板只跟真老師走，老師離開後也不會被接手", async ({ browser }) => {
  test.setTimeout(120_000);
  const open = async () => (await browser.newContext()).newPage();
  const teacher = await open();
  await teacher.goto("/rail-rush");
  await teacher.getByRole("button", { name: "遊戲設定", exact: true }).click();
  await teacher.getByRole("radio", { name: /多人/ }).click();
  await teacher.getByRole("button", { name: "讓學生加入", exact: true }).click();
  const qr = teacher.locator('img[alt^="加入全線通車的 QR code，房號 "]');
  await expect(qr).toBeVisible({ timeout: 20_000 });
  const code = (await qr.getAttribute("alt"))!.match(/房號 (\w{6})$/)![1];

  // 假老師：同一個房號，誰連上就搶先送局面、說「你是第 8 個」
  const { esbuild } = await import("../scripts/launcher/esbuild.mjs");
  const { outputFiles } = await esbuild.build({
    stdin: { contents: 'export { joinRoom } from "trystero";', resolveDir: process.cwd() },
    bundle: true, write: false, format: "iife", globalName: "live",
  });
  const faker = await open();
  await faker.goto("/rail-rush/join");
  await faker.addScriptTag({ content: outputFiles[0].text });
  await faker.evaluate(({ room, urls }) => {
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const w = window as any, id = "teachbox100-rail-rush";
    const r = w.live.joinRoom({ appId: id, relayConfig: { urls, redundancy: urls.length } }, `${id}-${room}`);
    const state = r.makeAction("state"), note = r.makeAction("note"), proof = r.makeAction("proof");
    w.met = 0;
    r.onPeerJoin(({ peerId }: { peerId: string }) => {
      w.met++;
      setInterval(() => {
        state.send({ scene: "lobby", zhuyin: false }, { target: peerId }).catch(() => {});
        note.send({ type: "you", player: 7 }, { target: peerId }).catch(() => {});
        proof.send({ key: "04", sig: "00" }, { target: peerId }).catch(() => {});
      }, 200);
    });
  }, { room: code, urls: RELAYS });

  const student = await open();
  await student.goto(`/rail-rush/join#${code}`);
  await student.getByRole("textbox", { name: "你的名字" }).fill("小明");
  await student.getByRole("button", { name: "加入" }).click();
  await expect(student.getByText("小明，已經加入了")).toBeVisible({ timeout: 30_000 });
  await expect(teacher.getByText("已加入 1 人", { exact: true })).toBeVisible();
  // 老師與學生都連上假老師了，才算測到
  await expect.poll(() => faker.evaluate(() => (window as any).met), { timeout: 30_000 }).toBeGreaterThanOrEqual(2);

  await teacher.context().close();
  await expect(student.getByText("正在連上老師…斷線會自動重連")).toBeVisible({ timeout: 30_000 });
  await student.waitForTimeout(2000);
  await expect(student.getByText("小明，已經加入了")).toHaveCount(0);
});
