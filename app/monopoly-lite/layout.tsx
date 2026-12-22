import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = { ...buildMetadata("monopoly"), robots: { index: false, follow: false } };

export default function MonopolyLiteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
