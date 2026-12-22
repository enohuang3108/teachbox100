"use client";

import { liteWorld } from "@/components/practice-lite/LiteWorld";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { noise } from "./unit";

export default liteWorld(noise, BOOT_SRC, WORKER_SRC);
