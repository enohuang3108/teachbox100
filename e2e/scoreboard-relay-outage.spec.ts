import { expect, test, type WebSocketRoute } from "@playwright/test";

/**
 * 學校 wifi 卡住約 80 秒（請求逾時、不觸發 offline 事件）之後，學生端還能不能被老師重新配對。
 * Sentry TEACHBOX100-9 replay 3d89522b 的情境。手動 LIVE_WEBRTC=1 才跑。
 */
test.skip(!process.env.LIVE_WEBRTC, "requires public Nostr relays and WebRTC");

const OUTAGE_MS = Number(process.env.OUTAGE_MS ?? 90_000);

test("live: relay 斷線一段時間後恢復，學生端還能被老師重新配對", async ({ browser }) => {
  test.setTimeout(240_000);
  const teacherContext = await browser.newContext();
  const studentContext = await browser.newContext({ viewport: { width: 393, height: 852 } });

  let outage = false;
  let attemptsAfterOutage = 0;
  const live = new Set<WebSocketRoute>();
  await studentContext.routeWebSocket(/^wss:\/\//, (ws) => {
    if (outage) return void ws.close();
    if (outageEndedAt) attemptsAfterOutage++;
    ws.connectToServer();
    live.add(ws);
  });
  let outageEndedAt = 0;

  const teacher = await teacherContext.newPage();
  const student = await studentContext.newPage();
  try {
    await teacher.goto("/scoreboard");
    await teacher.getByRole("button", { name: "開始使用" }).click();
    const toggle = teacher.getByRole("switch", { name: /連線搶答/ });
    await toggle.click();
    const qr = teacher.locator('img[alt^="加入搶答的 QR code，房號 "]');
    await expect(qr).toBeVisible({ timeout: 20_000 });
    const code = (await qr.getAttribute("alt"))!.match(/房號 (\w{4})$/)![1];

    await student.goto(`/scoreboard/join#${code}`);
    await student.getByRole("textbox", { name: "你的名字" }).fill("小明");
    await student.getByRole("button", { name: "加入" }).click();
    await expect(teacher.getByText("已加入 1 人", { exact: true })).toBeVisible({ timeout: 30_000 });
    console.log("joined; starting outage");

    outage = true;
    for (const ws of live) await ws.close().catch(() => {});
    live.clear();
    await student.waitForTimeout(OUTAGE_MS);
    outage = false;
    outageEndedAt = Date.now();
    console.log("outage over");

    const buzz = student.getByRole("button", { name: "搶答" });
    console.log("student connected right after outage:", await buzz.isEnabled());

    // 老師關掉分頁再重開（房號存在 localStorage，會沿用）：直連一定斷，學生只能靠 relay 重新找到老師
    await teacher.close();
    await expect(buzz).toBeDisabled({ timeout: 60_000 });
    console.log("teacher closed; student disconnected");
    const teacher2 = await teacherContext.newPage();
    await teacher2.goto("/scoreboard");
    const startBtn = teacher2.getByRole("button", { name: "開始使用" });
    if (await startBtn.isVisible().catch(() => false)) await startBtn.click();
    const toggle2 = teacher2.getByRole("switch", { name: /連線搶答/ });
    if (!(await toggle2.isChecked())) await toggle2.click();
    const qr2 = teacher2.locator('img[alt^="加入搶答的 QR code，房號 "]');
    await expect(qr2).toBeVisible({ timeout: 20_000 });
    const code2 = (await qr2.getAttribute("alt"))!.match(/房號 (\w{4})$/)![1];
    console.log("room code before/after reopen:", code, code2);
    expect(code2).toBe(code);

    const rejoined = await expect(buzz).toBeEnabled({ timeout: 45_000 }).then(() => true, () => false);
    const relayDown = await student.getByText("連不上配對伺服器").isVisible();
    console.log({ attemptsAfterOutage, rejoined, relayDown });
    expect(rejoined).toBe(true);
  } finally {
    await teacherContext.close();
    await studentContext.close();
  }
});
