"use client";

import { ChangePage } from "@/components/coin/ChangePage";
import Engine from "@/components/coin-change-lite/Engine";

export default function Page() {
  return <ChangePage Engine={Engine} />;
}
