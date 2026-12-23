"use client";

import { liteWorld } from "@/components/practice-lite/LiteWorld";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { coinValue } from "./unit";

export default liteWorld(coinValue, BOOT_SRC, WORKER_SRC);
