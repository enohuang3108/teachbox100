// 用自己引擎的單元：網址在 lite-units.json（node 腳本、Playwright 也讀），這裡接上各單元的啟動與預熱。
// 新單元：json 加一列、這裡的 UNITS 與 WORKERS 各加一個；lib/gl/lite-units.test.ts 會檢查兩邊與檔案都齊。
import { cannon } from "@/components/cannon-lite/unit";
import { WORKER_URL as CANNON_WORKER } from "@/components/cannon-lite/generated/boot";
import { coinIntro } from "@/components/coin-intro-lite/unit";
import { WORKER_URL as COIN_INTRO_WORKER } from "@/components/coin-intro-lite/generated/boot";
import { coinHub } from "@/components/coin-hub-lite/unit";
import { WORKER_URL as COIN_HUB_WORKER } from "@/components/coin-hub-lite/generated/boot";
import { clock } from "@/components/clock-lite/unit";
import { WORKER_URL as CLOCK_WORKER } from "@/components/clock-lite/generated/boot";
import { coinBuy } from "@/components/coin-buy-lite/unit";
import { WORKER_URL as COIN_BUY_WORKER } from "@/components/coin-buy-lite/generated/boot";
import { coinChange } from "@/components/coin-change-lite/unit";
import { WORKER_URL as COIN_CHANGE_WORKER } from "@/components/coin-change-lite/generated/boot";
import { coinEquivalent } from "@/components/coin-equivalent-lite/unit";
import { WORKER_URL as COIN_EQUIVALENT_WORKER } from "@/components/coin-equivalent-lite/generated/boot";
import { coinValue } from "@/components/coin-value-lite/unit";
import { WORKER_URL as COIN_VALUE_WORKER } from "@/components/coin-value-lite/generated/boot";
import { multiplication } from "@/components/multiplication-lite/unit";
import { WORKER_URL as MULTIPLICATION_WORKER } from "@/components/multiplication-lite/generated/boot";
import { noise } from "@/components/noise-lite/unit";
import { WORKER_URL as NOISE_WORKER } from "@/components/noise-lite/generated/boot";
import { scoreboard } from "@/components/scoreboard-lite/unit";
import { WORKER_URL as SCOREBOARD_WORKER } from "@/components/scoreboard-lite/generated/boot";
import { coinPay } from "@/components/coin-pay-lite/unit";
import { WORKER_URL as COIN_PAY_WORKER } from "@/components/coin-pay-lite/generated/boot";
import { draw } from "@/components/draw-lite/unit";
import { WORKER_URL as DRAW_WORKER } from "@/components/draw-lite/generated/boot";
import { home } from "@/components/home-lite/unit";
import { WORKER_URL as HOME_WORKER } from "@/components/home-lite/generated/boot";
import { monopoly } from "@/components/monopoly-lite/unit";
import { WORKER_URL as MONOPOLY_WORKER } from "@/components/monopoly-lite/generated/boot";
import { morris } from "@/components/morris-lite/unit";
import { WORKER_URL as MORRIS_WORKER } from "@/components/morris-lite/generated/boot";
import { quest } from "@/components/quest-lite/unit";
import { WORKER_URL as QUEST_WORKER } from "@/components/quest-lite/generated/boot";
import { railRush } from "@/components/rail-rush-lite/unit";
import { WORKER_URL as RAIL_RUSH_WORKER } from "@/components/rail-rush-lite/generated/boot";
import { territory } from "@/components/territory-lite/unit";
import { WORKER_URL as TERRITORY_WORKER } from "@/components/territory-lite/generated/boot";
import { password } from "@/components/ultimate-password-lite/unit";
import { WORKER_URL as PASSWORD_WORKER } from "@/components/ultimate-password-lite/generated/boot";
import paths from "./lite-units.json";
import { pathsOf, type LiteName, type LiteUnit } from "./lite-unit";
import { warmOnIntent } from "./shell";
import { noteWarm } from "./stall-report";

export const UNITS: Record<LiteName, LiteUnit> = { cannon, "coin-intro": coinIntro, "coin-hub": coinHub, clock, "coin-buy": coinBuy, "coin-change": coinChange, "coin-equivalent": coinEquivalent, "coin-value": coinValue, multiplication, noise, scoreboard, "coin-pay": coinPay, draw, home, monopoly, morris, quest, "rail-rush": railRush, territory, "ultimate-password": password };
const WORKERS: Record<LiteName, string> = {
  cannon: CANNON_WORKER, "coin-intro": COIN_INTRO_WORKER, "coin-hub": COIN_HUB_WORKER, clock: CLOCK_WORKER, "coin-buy": COIN_BUY_WORKER, "coin-change": COIN_CHANGE_WORKER, "coin-equivalent": COIN_EQUIVALENT_WORKER, "coin-value": COIN_VALUE_WORKER, multiplication: MULTIPLICATION_WORKER, noise: NOISE_WORKER, scoreboard: SCOREBOARD_WORKER, "coin-pay": COIN_PAY_WORKER, draw: DRAW_WORKER, home: HOME_WORKER, monopoly: MONOPOLY_WORKER, morris: MORRIS_WORKER, quest: QUEST_WORKER, "rail-rush": RAIL_RUSH_WORKER, territory: TERRITORY_WORKER, "ultimate-password": PASSWORD_WORKER,
};
/** 預熱時自己做的畫布的 class：首頁的畫布由 home.css 排版 */
const WARM_CLASS: Partial<Record<LiteName, string>> = { home: "", draw: "block size-full" };

/** 這個網址是不是用自己的引擎 */
export const isLitePath = (pathname: string) => Object.values(paths).some((u) => pathsOf(u).includes(pathname));

/** 滑到（聚焦、觸碰）任何一個單元的連結就先開 worker；每頁都掛，只帶各單元的小檔，不帶 worker 程式碼 */
export function warmAll() {
  const stops = (Object.keys(UNITS) as LiteName[]).flatMap((name) => {
    const unit = UNITS[name], url = WORKERS[name];
    return unit.paths.map((path) => warmOnIntent(path, unit.key, (canvas, search) => { const state = unit.start({ url }, canvas, search, path); noteWarm(state, path); return state; }, WARM_CLASS[name] ?? "size-full"));
  });
  return () => stops.forEach((stop) => stop());
}
