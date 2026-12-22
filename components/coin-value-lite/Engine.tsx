"use client";

import { liteWorld } from "@/components/practice-lite/LiteWorld";
import { BOOT_URL } from "./generated/boot";
import { WORKER_SRC } from "./generated/worker-src";
import { coinValue } from "./unit";

export default liteWorld(coinValue, BOOT_URL, WORKER_SRC);
