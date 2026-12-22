"use client";

import { MorrisPage } from "@/components/morris/MorrisPage";
import MorrisLite, { MorrisLiteCanvas } from "@/components/morris-lite/MorrisLite";

export default function Page() {
  return <MorrisPage Scene={MorrisLite} canvas={(started) => <MorrisLiteCanvas started={started} />} />;
}
