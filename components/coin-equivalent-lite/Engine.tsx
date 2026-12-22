"use client";

import { liteWorld } from "@/components/practice-lite/LiteWorld";
import { BOOT_URL } from "./generated/boot";
import { WORKER_SRC } from "./generated/worker-src";
import { coinEquivalent } from "./unit";

export default liteWorld(coinEquivalent, BOOT_URL, WORKER_SRC);
