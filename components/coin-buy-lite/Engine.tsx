"use client";

import { liteWorld } from "@/components/practice-lite/LiteWorld";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { coinBuy } from "./unit";

export default liteWorld(coinBuy, BOOT_SRC, WORKER_SRC);
