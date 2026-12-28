import { expect, test } from "@playwright/test";
import { openSetup } from "./open-setup";

test("班級名單存一次，轉盤和計分板都能選；匯出的備份在另一台匯入就有", async ({ page, browser }) => {
  await openSetup(page, "/draw/wheel");
  await page.getByRole("button", { name: "新增班級", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "新增班級" });
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(editor.getByRole("alert")).toHaveText("班級名稱還沒填");
  await editor.getByLabel("班級名稱").fill("三年二班");
  await editor.getByLabel(/^學生，一行一個/).fill("王一\n陳二\n林三");
  await editor.getByRole("button", { name: "儲存", exact: true }).click();
  await expect(page.getByLabel("名單，一行一個")).toHaveValue("王一\n陳二\n林三");

  await openSetup(page, "/scoreboard");
  await page.getByRole("button", { name: /^三年二班/ }).click();
  await expect(page.getByRole("spinbutton", { name: "組數" })).toHaveValue("3");
  await page.getByRole("button", { name: "換電腦／備份", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /^匯出/ }).click();
  const file = await (await download).path();

  const other = await browser.newPage();
  await openSetup(other, "/draw/wheel");
  await expect(other.getByRole("button", { name: /^三年二班/ })).toHaveCount(0);
  await other.getByRole("button", { name: "換電腦／備份", exact: true }).click();
  const input = other.locator('input[accept*="json"]');
  await input.setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from("{}") });
  await expect(other.getByRole("status")).toContainText("原本的資料沒有動");
  await input.setInputFiles({ name: "備份.json", mimeType: "application/json", buffer: (await import("node:fs")).readFileSync(file) });
  await expect(other.getByRole("status")).toContainText("匯入 1 份名單");
  await other.keyboard.press("Escape");
  await other.getByRole("button", { name: /^三年二班/ }).click();
  await expect(other.getByLabel("名單，一行一個")).toHaveValue("王一\n陳二\n林三");
  await other.close();
});

test("轉盤抽到一半重新整理接著抽，按離開才清掉", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openSetup(page, "/draw/wheel");
  await page.getByRole("button", { name: "開始", exact: true }).click();
  await page.getByRole("button", { name: "旋轉", exact: true }).click();
  const records = page.getByRole("complementary", { name: "已抽出的名單" }).getByRole("listitem");
  await expect(records).toHaveCount(1);
  const first = (await records.first().textContent())!;

  await page.reload();
  await expect(records).toHaveText([first]);
  await page.getByRole("button", { name: "離開", exact: true }).click();
  await page.getByRole("dialog", { name: "要離開轉盤嗎？" }).getByRole("button", { name: "離開", exact: true }).click();
  await expect(page.getByRole("button", { name: "開始", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "開始", exact: true })).toBeVisible();
});
