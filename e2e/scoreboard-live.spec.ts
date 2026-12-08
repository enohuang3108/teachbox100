import { expect, test } from "@playwright/test";

/**
 * 真實 WebRTC smoke test：只在手動執行 LIVE_WEBRTC=1 時跑，不能當 CI gate。
 * 它量測學生送出加入，到老師端名單出現的時間；超過五秒即代表上課現場會感到拖慢。
 */
test.skip(!process.env.LIVE_WEBRTC, "requires public Nostr relays and WebRTC");

test("live: 學生加入會在五秒內顯示於老師端", async ({ browser }) => {
  test.setTimeout(45_000);
  const teacherContext = await browser.newContext();
  const studentContext = await browser.newContext({ viewport: { width: 393, height: 852 } });
  const teacher = await teacherContext.newPage();
  const student = await studentContext.newPage();
  const signals: string[] = [];
  for (const [name, page] of [["teacher", teacher], ["student", student]] as const) {
    page.on("console", (message) => signals.push(`${name} console ${message.type()}: ${message.text()}`));
    page.on("pageerror", (error) => signals.push(`${name} pageerror: ${error.message}`));
    page.on("response", (response) => {
      if (response.status() >= 400) {
        signals.push(`${name} HTTP ${response.status()}: ${response.url()}`);
      }
    });
  }

  try {
    await teacher.goto("/");
    await teacher.goto("/scoreboard");
    await teacher.getByRole("button", { name: "開始使用" }).click();
    const linkSwitch = teacher.getByRole("switch", { name: /連線搶答/ });
    await linkSwitch.click();

    const qr = teacher.locator('img[alt^="加入搶答的 QR code，房號 "]');
    await expect(qr).toBeVisible({ timeout: 15_000 });
    const code = (await qr.getAttribute("alt"))!.match(/房號 (\w{4})$/)![1];

    await student.goto(`/scoreboard/join#${code}`);
    await student.getByRole("textbox", { name: "你的名字" }).fill("本機測試");
    await teacher.evaluate(() => {
      const state = window as unknown as { qaSeenAt?: number };
      const observer = new MutationObserver(() => {
        if (document.body.textContent?.includes("已加入 1 人")) {
          state.qaSeenAt ??= Date.now();
          observer.disconnect();
        }
      });
      observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await student.getByRole("button", { name: "加入" }).evaluate((button) => {
      button.addEventListener("click", () => {
        (window as unknown as { qaJoinAt: number }).qaJoinAt = Date.now();
      }, { capture: true, once: true });
    });
    await student.getByRole("button", { name: "加入" }).click();
    await expect(teacher.getByText("已加入 1 人", { exact: true })).toBeVisible({ timeout: 15_000 });
    const seenAt = await teacher.evaluate(() => (window as unknown as { qaSeenAt: number }).qaSeenAt);
    const joinAt = await student.evaluate(() => (window as unknown as { qaJoinAt: number }).qaJoinAt);
    const elapsed = seenAt - joinAt;
    expect(elapsed).toBeGreaterThanOrEqual(0);
    test.info().annotations.push({ type: "join-ms", description: `${Math.round(elapsed)}` });
    expect(elapsed).toBeLessThan(5_000);
  } catch (error) {
    await test.info().attach("signaling-log", {
      body: signals.join("\n"),
      contentType: "text/plain",
    });
    throw new Error(`${error instanceof Error ? error.message : String(error)}\n\n${signals.join("\n")}`);
  } finally {
    await teacherContext.close();
    await studentContext.close();
  }
});

test("live: 老師開房 100 秒後，學生還是加得進來", async ({ browser }) => {
  test.setTimeout(240_000);
  const teacherContext = await browser.newContext();
  const teacher = await teacherContext.newPage();
  try {
    await teacher.goto("/scoreboard");
    await teacher.getByRole("button", { name: "開始使用" }).click();
    await teacher.getByRole("switch", { name: /連線搶答/ }).click();
    const qr = teacher.locator('img[alt^="加入搶答的 QR code，房號 "]');
    await expect(qr).toBeVisible({ timeout: 20_000 });
    const code = (await qr.getAttribute("alt"))!.match(/房號 (\w{4})$/)![1];
    await teacher.waitForTimeout(100_000);
    // 由誰發起連線看雙方隨機編號，一個學生可能剛好碰不到，連試四個
    for (let i = 1; i <= 4; i++) {
      const studentContext = await browser.newContext({ viewport: { width: 393, height: 852 } });
      const student = await studentContext.newPage();
      await student.goto(`/scoreboard/join#${code}`);
      await student.getByRole("textbox", { name: "你的名字" }).fill(`學生${i}`);
      await student.getByRole("button", { name: "加入" }).click();
      await expect(student.getByRole("button", { name: "搶答" })).toBeEnabled({ timeout: 20_000 });
      await studentContext.close();
    }
  } finally {
    await teacherContext.close();
  }
});
