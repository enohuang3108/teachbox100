"use client";

import { CannonPage } from "@/components/cannon/CannonPage";
import { LiteCanvas } from "@/components/cannon-lite/LiteCanvas";
import LiteScene from "@/components/cannon-lite/LiteScene";

export default function Page() {
  return <CannonPage Scene={LiteScene} canvas={(started) => <LiteCanvas started={started} />} />;
}
