import { expect, type Page } from "@playwright/test";

type Sent = { unit: string; hash: string };

/** 攔下建立連結的 API，不寫進資料庫；回傳的 url 就是 /s/<代碼> 會導去的網址，用 receiveShare 打開 */
export async function interceptShare(page: Page) {
  let sent: Sent | undefined;
  await page.route("**/api/share", (route) => {
    sent = route.request().postDataJSON() as Sent;
    return route.fulfill({ json: { id: "abcdEFGH", expiresAt: Date.now() + 365 * 86_400_000 } });
  });
  return async (path: string, timeout?: number) => {
    await expect(page.getByRole("textbox", { name: "分享連結" })).toHaveValue(/\/s\/abcdEFGH$/, { timeout });
    return { ...sent!, url: new URL(`${path}#share=abcdEFGH`, page.url()).toString() };
  };
}

export async function receiveShare(page: Page, share: Sent & { url: string }) {
  await page.route("**/api/share/abcdEFGH", (route) =>
    route.fulfill({ json: { unit: share.unit, hash: share.hash, expiresAt: Date.now() + 365 * 86_400_000 } }));
  await page.goto(share.url, { waitUntil: "domcontentloaded" });
}
