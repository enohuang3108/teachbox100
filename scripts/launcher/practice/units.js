// 教學單元的場景與「會出現哪些東西」：匯出時照著走一遍，場上出現過的形狀都放進場景檔。
// 新的狀態會長出新形狀就加在 tour，漏了 worker 會回報 missing（e2e 會紅）。
import { clockOpening } from "@/components/clock/opening";
import { clockPlace } from "@/components/clock/place";
import { hubPlace } from "@/components/coin-hub/place";
import { balancePlace } from "@/components/coin/balance-place";
import { changeOpening, equivalentOpening, valueOpening } from "@/components/coin/opening";
import { picnicPlace } from "@/components/coin/picnic-place";
import { tillPlace } from "@/components/coin/till-place";
import { multiplicationOpening } from "@/components/multiplication/opening";
import { farmPlace } from "@/components/multiplication/place";
import { noiseOpening } from "@/components/noise/opening";
import { meadowPlace } from "@/components/noise/place";
import { scoreboardOpening } from "@/components/scoreboard/opening";
import { fieldPlace } from "@/components/scoreboard/place";
import { buyOpening, payOpening } from "@/components/shop/opening";
import { buyPlace, payPlace } from "@/components/shop/place";
import { AVAILABLE_COINS } from "@/lib/constants/game";
import { PRODUCTS } from "@/lib/constants/products";
import { SPECIES } from "@/lib/noise/meadow";
import { MAX_TEAMS } from "@/lib/scoreboard/rules";

const VALUES = AVAILABLE_COINS.map(({ value }) => value);
const every = VALUES.map((value, id) => ({ id, value }));
const products = PRODUCTS.map((p) => p.id);

/** tour(tall)：依序 set 的狀態；第一個是頁面一打開的樣子（排先後用）。products：要不要帶 27 個商品 */
export const UNITS = {
  clock: { place: clockPlace, tour: () => [clockOpening(), { ...clockOpening(), hour: 14, minute: 50, minutes: false }] },
  "coin-buy": {
    place: buyPlace, products,
    tour: (tall) => { const open = buyOpening(tall); return [open, { ...open, cart: open.shelf.map(({ id }, key) => ({ key, id })), total: 123, coins: every }, { ...open, shelf: open.shelf.slice(0, 2) }]; },
  },
  "coin-change": { place: tillPlace, tour: (tall) => [changeOpening(tall), { ...changeOpening(tall), money: VALUES, coins: every }] },
  "coin-equivalent": { place: balancePlace, tour: (tall) => [equivalentOpening(tall), { ...equivalentOpening(tall), target: 1000, coins: every, wallet: VALUES }, { ...equivalentOpening(tall), coins: [] }] },
  "coin-hub": { place: hubPlace, tour: () => [{}] },
  "coin-pay": { place: payPlace, products, tour: (tall) => [payOpening(tall), { ...payOpening(tall), coins: every, wallet: VALUES }] },
  "coin-value": { place: picnicPlace, tour: (tall) => [valueOpening(tall), { ...valueOpening(tall), coins: VALUES, wallet: VALUES }] },
  multiplication: { place: farmPlace, tour: () => [multiplicationOpening(), { a: 9, b: 9, show: true, live: false }, { a: 2, b: 1, show: true, live: false }, { a: 6, b: 4, show: false, live: false }] },
  noise: { place: (ctx) => meadowPlace(ctx, { dice: () => ctx.theme.key === "winter" ? 0 : 0.99 }), packs: Object.keys(SPECIES), tour: () => [noiseOpening(), { ...noiseOpening(), demo: false, count: 99, level: 40 }, { ...noiseOpening(), demo: false, count: 99, level: 90, alert: true }] },
  scoreboard: { place: fieldPlace, tour: () => [scoreboardOpening(), scoreboardOpening(MAX_TEAMS), { count: 0, scores: [0, 99] }] },
};
