import { LiteHub } from "@/components/coin-hub-lite/LiteHub";
import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = buildMetadata("coin");

export default function Page() {
  return <LiteHub />;
}
