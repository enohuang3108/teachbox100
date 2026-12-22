import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = { ...buildMetadata("rail-rush"), robots: { index: false, follow: false } };

export default function RailRushLiteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
