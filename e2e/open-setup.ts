import type { Page } from "@playwright/test";
import { withoutWebGL } from "./without-webgl";
import liteUnits from "../lib/gl/lite-units.json" with { type: "json" };

/** 用自己引擎（lib/gl/lite-units.json）的網址 */
const pathsOf = (u: { path: string; also?: string[] }) => [u.path, ...(u.also ?? [])];
export const isLitePath = (path: string) => Object.values(liteUnits).some((u) => pathsOf(u).includes(path.split("?")[0]));

/** 設定頁就是單元頁的單元（PageTemplate 的 setup）：一進來設定卡就開著，步驟是上方分頁，沒有介紹頁與「下一步」 */
export const SETUP_PAGES = [...Object.values(liteUnits).flatMap((u) => ("setup" in u ? pathsOf(u) : [])), "/quiz/cannon", "/rail-rush", "/monopoly", "/quiz/quest", "/quiz/territory", "/quiz/morris", "/memory", "/ultimate-password", "/clock/current-time", "/coin/equivalent", "/coin/value", "/coin/pay", "/coin/buy", "/coin/change", "/multiplication", "/noise"];

/** 進單元並打開設定 */
export async function openSetup(page: Page, path: string, start: string | RegExp = "開始使用") {
  const setupPage = SETUP_PAGES.includes(path) || path.startsWith("/draw/");
  // 這些頁一進來就畫 3D，CPU 畫會拖慢整批測試；3D 演出歸實機檢查（docs/testing.md）。
  // 自己引擎的頁例外：它就是要測 3D 那條路（關掉 WebGL 會退成平面版，測了等於沒測）
  if (setupPage && !isLitePath(path)) await withoutWebGL(page);
  await page.goto(path, { waitUntil: "domcontentloaded" });
  // 設定卡等瀏覽器端準備好才出現，機器忙時不只 5 秒
  if (setupPage) await page.getByRole("dialog").waitFor();
  else await page.getByRole("button", { name: start, exact: true }).click();
}
