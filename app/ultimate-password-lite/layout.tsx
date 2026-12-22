import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = { ...buildMetadata("ultimate-password"), robots: { index: false, follow: false } };

export default function UltimatePasswordLiteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
