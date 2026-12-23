import { ClockPage } from "@/components/clock/ClockPage";
import { clockOpening } from "@/components/clock/opening";
import { ChangePage } from "@/components/coin/ChangePage";
import { EquivalentPage } from "@/components/coin/EquivalentPage";
import { ValuePage } from "@/components/coin/ValuePage";
import { changeOpening, equivalentOpening, valueOpening } from "@/components/coin/opening";
import { MultiplicationPage } from "@/components/multiplication/MultiplicationPage";
import { multiplicationOpening } from "@/components/multiplication/opening";
import { NoisePage } from "@/components/noise/NoisePage";
import { noiseOpening } from "@/components/noise/opening";
import type { Engine, EngineProps } from "@/components/practice/Spots";
import { scoreboardOpening } from "@/components/scoreboard/opening";
import { ScoreboardPage } from "@/components/scoreboard/ScoreboardPage";
import { BuyPage } from "@/components/shop/BuyPage";
import { buyOpening, payOpening } from "@/components/shop/opening";
import { PayPage } from "@/components/shop/PayPage";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// 橫的螢幕；真的頁面要量過才知道
vi.mock("@/components/shop/useTall", () => ({ useTall: () => [null, false] }));
// 這個套件的匯入路徑只有 Next 自己的打包解得開
vi.mock("next-view-transitions", () => ({ Link: () => null, useTransitionRouter: () => ({}) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/", useRouter: () => ({}), useSearchParams: () => new URLSearchParams() }));

// 自己的引擎在頁面接上之前，先照 opening 擺好 3D。跟頁面一打開的狀態不一樣的話，React 接手那一刻畫面會跳一下
describe("教學單元的 3D 開場跟頁面一打開的狀態一樣", () => {
  it.each<[string, ComponentType<{ Engine: Engine }>, unknown]>([
    ["時鐘", ClockPage, clockOpening()],
    ["付款", PayPage, payOpening(false)],
    ["購物", BuyPage, buyOpening(false)],
    ["找零", ChangePage, changeOpening(false)],
    ["等值換算", EquivalentPage, equivalentOpening(false)],
    ["計算金錢", ValuePage, valueOpening(false)],
    ["九九乘法", MultiplicationPage, multiplicationOpening()],
    ["噪音計", NoisePage, noiseOpening()],
    ["計分板", ScoreboardPage, scoreboardOpening()],
  ])("%s", (_, Page, opening) => {
    let seen: EngineProps | null = null;
    renderToStaticMarkup(createElement(Page, { Engine: (props) => ((seen = props), null) }));
    // 引擎在伺服器的 HTML 裡就要有，不能等 hydrate
    expect(seen).not.toBeNull();
    expect(seen!.shot).toBe("setup");
    // 送進 worker 的是副本，undefined 與欄位順序也要一樣（world.ts 用 JSON 比）
    expect(JSON.stringify(seen!.state)).toBe(JSON.stringify(opening));
  });
});
