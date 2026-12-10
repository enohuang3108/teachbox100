import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = buildMetadata("monopoly");

export default function MonopolyLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
