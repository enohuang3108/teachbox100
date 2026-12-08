import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { Dialog } from "@/components/atoms/shadcn/dialog";
import { StepSetup } from "@/components/organisms/StepSetup";

vi.mock("next/navigation", () => ({ usePathname: () => "/unit" }));

const icon = (() => null) as never;
const steps = ["bank", "assist"].map((key) => ({ key, label: key, icon, summary: "", content: null }));
/** 設定一打開（停在第一站）有沒有「顯示注音」 */
const offered = (props: object, first = "bank") =>
  renderToStaticMarkup(
    createElement(Dialog, { open: true }, createElement(StepSetup, {
      title: "設定", startLabel: "開始", onStart: () => {}, ...props,
      steps: first === "bank" ? steps : steps.toReversed(),
    })),
  ).includes('aria-label="顯示注音"');

it("沒有題目可讀的單元不給注音開關", () => expect(offered({})).toBe(false));
it("金錢、時鐘、九九乘法每一站都有", () => expect(offered({ offerZhuyin: true })).toBe(true));
it("出題遊戲只在輔助那一站有", () => {
  expect(offered({ zhuyinStepKey: "assist" })).toBe(false);
  expect(offered({ zhuyinStepKey: "assist" }, "assist")).toBe(true);
});
