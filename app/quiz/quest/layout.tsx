import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = buildMetadata("quiz-quest");

export default function QuestLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
