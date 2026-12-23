"use client";

import { RailRushPage } from "@/components/rail-rush/RailRushPage";
import RailLite, { RailLiteCanvas } from "@/components/rail-rush-lite/RailLite";
import { firstMap } from "@/components/rail-rush-lite/unit";

export default function Page() {
  return <RailRushPage Scene={RailLite} canvas={(started) => <RailLiteCanvas started={started} />} firstMap={firstMap} />;
}
