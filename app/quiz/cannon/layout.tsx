import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = buildMetadata("quiz-cannon");

export default function CannonLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
