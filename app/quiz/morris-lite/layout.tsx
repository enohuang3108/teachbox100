import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = { ...buildMetadata("quiz-morris"), robots: { index: false, follow: false } };

export default function MorrisLiteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
