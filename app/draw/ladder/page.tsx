"use client";

import { lite } from "@/components/draw-lite/version";
import { LadderPage } from "@/components/draw/LadderPage";

export default function Page() {
  return <LadderPage {...lite("ladder")} />;
}
