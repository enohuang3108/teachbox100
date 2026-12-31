import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = buildMetadata("rail-rush");

export default function RailRushLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
