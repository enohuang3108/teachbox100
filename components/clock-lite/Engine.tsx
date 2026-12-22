"use client";

import { liteWorld } from "@/components/practice-lite/LiteWorld";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { clock } from "./unit";

export default liteWorld(clock, BOOT_SRC, WORKER_SRC);
