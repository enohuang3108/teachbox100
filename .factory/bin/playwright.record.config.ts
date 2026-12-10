import base from "../../playwright.config";

// verify drive 專用：跟專案同一份設定，多錄影。尺寸固定，各段才接得成一支 run.mp4
export default {
  ...base,
  testDir: "../../e2e",
  // drive 指名要跑哪一支，手機也不設限
  projects: base.projects!.map(({ testMatch: _, ...project }) => project),
  use: { ...base.use, video: { mode: "on" as const, size: process.env.BRIGADE_PROJECT === "mobile" ? { width: 392, height: 726 } : { width: 1280, height: 720 } } },
};
