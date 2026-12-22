import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = { ...buildMetadata("quiz-quest"), robots: { index: false, follow: false } };

export default function QuestLiteLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
