import "server-only";
import { lookOf, type Walker } from "@/lib/sponsor";
import { listSponsors } from "@/lib/sponsor-store";
import { unstable_cache } from "next/cache";

export const WALL_TAG = "sponsor-wall";
// 付款成功會馬上更新；30 分鐘是給藏名字的指令，再短的話 Neon 一直被叫醒，用掉免費的運算時數
const cached = unstable_cache(() => listSponsors(), [WALL_TAG], { tags: [WALL_TAG], revalidate: 1800 });

/** 廣場上的人。mine 是剛付完款那筆的訂單編號，標出來並排第一個；編號只留在伺服器。名單讀不到就當沒有人，頁面照常打開 */
export async function sponsorWall(mine?: string): Promise<{ total: number; walkers: Walker[] }> {
  try {
    const { total, sponsors } = await cached();
    const walkers = sponsors.map(({ ids, name, cups }) => ({
      name,
      cups,
      // 衣服照第一次請的那筆，之後再請還是同一個小人
      look: lookOf(ids[ids.length - 1]),
      ...(mine && ids.includes(mine) && { mine: true }),
    }));
    return { total, walkers: walkers.sort((a, b) => Number(b.mine ?? 0) - Number(a.mine ?? 0)) };
  } catch (error) {
    console.error("[sponsor] wall failed", error);
    return { total: 0, walkers: [] };
  }
}
