import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = { ...buildMetadata("quiz-cannon"), robots: { index: false, follow: false } };

export default function CannonLiteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
