"use client";

import { TerritoryPage } from "@/components/territory/TerritoryPage";
import TerritoryLite, { TerritoryLiteCanvas } from "@/components/territory-lite/TerritoryLite";

export default function Page() {
  return <TerritoryPage Scene={TerritoryLite} canvas={(started) => <TerritoryLiteCanvas started={started} />} />;
}
