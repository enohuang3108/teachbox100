"use client";

import { ClockPage } from "@/components/clock/ClockPage";
import Engine from "@/components/clock-lite/Engine";

export default function Page() {
  return <ClockPage Engine={Engine} />;
}
