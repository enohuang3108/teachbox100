import { STAGE_COLORS } from "@/components/home/stage";
import { Newcomer } from "@/components/sponsor/Newcomer";
import { PendingRefresh } from "@/components/sponsor/PendingRefresh";
import { SponsorScene } from "@/components/sponsor/SponsorScene";
import { lookOf, type Walker } from "@/lib/sponsor";
import { findOrder } from "@/lib/sponsor-store";
import { sponsorWall } from "@/lib/sponsor-wall";
import { plainMetadata } from "@/lib/seo";
import { Link } from "next-view-transitions";
import { redirect } from "next/navigation";

export const metadata = plainMetadata({
  title: "感謝您的支持",
  description: "TeachBox100 的教材全部免費，謝謝你請我喝咖啡。",
  path: "/sponsor/thanks",
  robots: { index: false },
});

const BUTTON =
  "bg-ink text-paper focus-visible:ring-ring duration-press mt-8 rounded-full px-7 py-3.5 text-[19px] leading-normal font-extrabold whitespace-nowrap transition-transform ease-out focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.97]";

export default async function Page({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const id = (await searchParams).order;
  // 讀不到訂單跟「還在確認」一樣處理：錢可能已經付了，不能說失敗
  const order = await findOrder(id).catch((error: unknown) => {
    console.error("[sponsor] order lookup failed", error);
    return undefined;
  });
  if (order === null) redirect("/sponsor");
  const paid = id && order?.paid ? order : null;
  // 以前用同一個名字請過的話，是同一個小人、杯數加起來
  const me: Walker | null = paid && id ? ((await sponsorWall(id)).walkers.find((w) => w.mine) ?? { name: paid.name, cups: paid.cups, look: lookOf(id) }) : null;

  return (
    <main className="sponsor-page" style={{ backgroundColor: STAGE_COLORS[0] }}>
      <div className="sponsor" data-page="thanks">
        <div className="sponsor-copy">
          {paid ? (
            <>
              <h1>
                感謝您對
                <br />
                這個專案的支持
              </h1>
              <Link href={`/sponsor?me=${id}#plaza`} className={BUTTON}>
                查看貢獻
              </Link>
            </>
          ) : (
            <>
              <h1>付款確認中</h1>
              <p className="sponsor-lead">
                <span>還在等付款結果，</span>
                <span>確認後這一頁會自己更新。</span>
                <span>請先不要重新付款。</span>
                <PendingRefresh />
              </p>
            </>
          )}
        </div>
        <SponsorScene page="thanks" cups={order?.cups ?? 1} away={!paid}>
          {me && <Newcomer who={me} />}
        </SponsorScene>
      </div>
    </main>
  );
}
