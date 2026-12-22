"use client";

import { MultiplicationPage } from "@/components/multiplication/MultiplicationPage";
import Engine from "@/components/multiplication-lite/Engine";

export default function Page() {
  return <MultiplicationPage Engine={Engine} />;
}
