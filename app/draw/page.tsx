import { LiteHub } from "@/components/draw-lite/LiteHub";
import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = buildMetadata("draw");

export default function Page() {
  return <LiteHub />;
}
