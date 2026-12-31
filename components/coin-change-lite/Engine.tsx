"use client";

import { liteWorld } from "@/components/practice-lite/LiteWorld";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { coinChange } from "./unit";

export default liteWorld(coinChange, BOOT_SRC, WORKER_SRC);
