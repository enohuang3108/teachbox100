import { defineConfig, devices } from "@playwright/test";

// 開發機 3100 常有人在用：E2E_PORT=3199 另開一台，搭配 NEXT_DIST_DIR 才不會跟那台搶 .next
const port = process.env.E2E_PORT ?? "3100";
const serverMode = process.env.E2E_SERVER_MODE === "production" ? "start" : "dev";
// 只給 E2E_PORT 不給 NEXT_DIST_DIR，第二台會蓋掉 3100 那台的 .next（09-07、09-20、09-29 三次）；非 3100 自己分一份
const distDir = process.env.NEXT_DIST_DIR ?? (port === "3100" ? undefined : `.next-e2e-${port}`);

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // 預設是核心數一半（這台 5 個），16 GB 機器同時開好幾個 session 時會被 Chromium 吃滿
  workers: 2,
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: "on-first-retry",
    // 先放舊資料再進首頁的測試會被當成以前來過，改名通知會蓋住整頁；要測通知的自己換回空的（renamed-notice.spec.ts）
    storageState: { cookies: [], origins: [{ origin: `http://127.0.0.1:${port}`, localStorage: [{ name: "renamed-notice", value: "seen" }] }] },
    // headless 預設用 CPU 模擬顯示卡，3D 單元一個測試要十幾秒；E2E_GPU=1 在 Mac 上改用真的顯示卡（截圖基準線是用預設拍的，visual.spec 不要開）
    ...(process.env.E2E_GPU === "1" && { launchOptions: { args: ["--use-angle=metal", "--enable-gpu"] } }),
  },
  expect: {
    toHaveScreenshot: {
      // 字體 hinting 與抗鋸齒在不同機器上差一兩個像素，1% 以下不算退化
      maxDiffPixelRatio: 0.01,
      animations: "disabled",
      caret: "hide",
      scale: "css",
    },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      use: { ...devices["Pixel 5"] },
      // 規則與流程桌機驗過就夠；手機只跑版面、觸控與主要入口會不一樣的。新增手機專屬的 spec 要加進來
      testMatch: /\/(visual|home|setup-and-start|coin-buy-cart|practice-engine|ichiban|multiplication-finish|question-answer-length|shared-bank-selection)\.spec\.ts$/,
    },
  ],
  webServer: {
    // 不重用 3000 等預設埠：開發機常同時跑著另一個 Next 專案，
    // 重用會讓測試看似通過、實際卻驗證了錯的網站。
    command: `pnpm exec next ${serverMode} . --hostname 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    // QA 手動階段已驗明同一個本機測試站時，可明確指定重用；預設仍避免誤接別的專案。
    reuseExistingServer: process.env.E2E_REUSE_SERVER === "1",
    timeout: 120_000,
    // Sentry server SDK 在執行期讀這個，測試噴的錯才不會混進 production
    env: { SENTRY_ENVIRONMENT: "e2e", ...(distDir && { NEXT_DIST_DIR: distDir }) },
  },
});
