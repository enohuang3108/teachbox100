"use client";

import { lite } from "@/components/draw-lite/version";
import { DicePage } from "@/components/draw/DicePage";

export default function Page() {
  return <DicePage {...lite("dice")} />;
}
