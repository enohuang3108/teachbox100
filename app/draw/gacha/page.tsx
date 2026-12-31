"use client";

import { lite } from "@/components/draw-lite/version";
import { GachaPage } from "@/components/draw/GachaPage";

export default function Page() {
  return <GachaPage {...lite("gacha")} />;
}
