"use client";

import { liteWorld } from "@/components/practice-lite/LiteWorld";
import { BOOT_SRC, WORKER_SRC } from "./generated/worker-src";
import { multiplication } from "./unit";

export default liteWorld(multiplication, BOOT_SRC, WORKER_SRC);
