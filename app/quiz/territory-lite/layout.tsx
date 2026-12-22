import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = { ...buildMetadata("quiz-territory"), robots: { index: false, follow: false } };

export default function TerritoryLiteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
