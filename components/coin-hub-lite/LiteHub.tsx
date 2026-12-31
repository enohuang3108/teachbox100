"use client";

import { CoinHubPage } from "@/components/coin-hub/CoinHubPage";
import { liteWorld } from "@/components/practice-lite/LiteWorld";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { coinHub } from "./unit";

const Engine = liteWorld(coinHub, BOOT_SRC, WORKER_SRC);

/** app/coin/page.tsx 要匯出 metadata，只能是伺服器元件；元件不能從那邊當 props 傳，所以在這裡接 */
export const LiteHub = () => <CoinHubPage Engine={Engine} />;
