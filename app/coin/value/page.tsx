"use client";

import { ValuePage } from "@/components/coin/ValuePage";
import Engine from "@/components/coin-value-lite/Engine";

export default function Page() {
  return <ValuePage Engine={Engine} />;
}
