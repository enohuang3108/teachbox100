"use client";

import { liteWorld } from "@/components/practice-lite/LiteWorld";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { scoreboard } from "./unit";

export default liteWorld(scoreboard, BOOT_SRC, WORKER_SRC);
