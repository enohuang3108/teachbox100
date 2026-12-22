import { HubPage } from "@/components/draw/HubPage";
import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = buildMetadata("draw");

export default function Page() {
  return <HubPage />;
}
