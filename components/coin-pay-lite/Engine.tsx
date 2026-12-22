"use client";

import { liteWorld } from "@/components/practice-lite/LiteWorld";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { coinPay } from "./unit";

export default liteWorld(coinPay, BOOT_SRC, WORKER_SRC);
