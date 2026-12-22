"use client";

import { liteWorld } from "@/components/practice-lite/LiteWorld";
import { BOOT_URL } from "./generated/boot";
import { WORKER_SRC } from "./generated/worker-src";
import { clock } from "./unit";

export default liteWorld(clock, BOOT_URL, WORKER_SRC);
