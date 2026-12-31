"use client";

import { lite } from "@/components/draw-lite/version";
import { WheelPage } from "@/components/draw/WheelPage";

export default function Page() {
  return <WheelPage {...lite("wheel")} />;
}
