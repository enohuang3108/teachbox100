"use client";

import { NoisePage } from "@/components/noise/NoisePage";
import Engine from "@/components/noise-lite/Engine";

export default function Page() {
  return <NoisePage Engine={Engine} />;
}
