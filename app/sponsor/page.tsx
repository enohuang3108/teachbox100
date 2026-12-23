import { STAGE_COLORS } from "@/components/home/stage";
import { Plaza } from "@/components/sponsor/Plaza";
import { SponsorPage } from "@/components/sponsor/SponsorPage";
import { sponsorWall } from "@/lib/sponsor-wall";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "買杯咖啡支持專案",
  description: "TeachBox100 的教材全部免費。如果它幫上了你的課堂，歡迎請我喝杯咖啡。",
  alternates: { canonical: "/sponsor" },
  robots: { index: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; me?: string }> }) {
  const { status, me } = await searchParams;
  const { total, walkers } = await sponsorWall(me);
  return (
    <main className="sponsor-page" style={{ backgroundColor: STAGE_COLORS[0] }}>
      <div className="sponsor" data-page="sponsor">
        <SponsorPage failed={status === "failed"} />
      </div>
      <Plaza walkers={walkers} total={total} />
    </main>
  );
}
