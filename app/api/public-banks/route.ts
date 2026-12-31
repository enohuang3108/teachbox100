import { searchFrom } from "@/lib/library/public";
import { searchPublic } from "@/lib/library/public-server";
import { allowSearch } from "@/lib/short-link";
import { NextResponse } from "next/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/**
 * CDN 先給手上那份、背後再更新，老師不用等伺服器醒來。收回的題庫最多再列一小時，但代碼已經停了，預覽和加入都不行；
 * 官方題庫不會收回，留一天。瀏覽器自己不留（max-age=0）：畫面另外記 5 分鐘，改過自己的共享就重拿。
 */
const kept = (official: boolean) => `public, max-age=0, s-maxage=300, stale-while-revalidate=${official ? 86_400 : 3_600}`;

/** 找共享題庫，不用登入 */
export async function GET(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  try {
    if (!(await allowSearch(ip))) return fail("too many", 429);
    const search = searchFrom(new URL(request.url).searchParams);
    if (!search) return fail("invalid", 400);
    return NextResponse.json(await searchPublic(search), { headers: { "Cache-Control": kept(search.official) } });
  } catch (error) {
    console.error("[public-banks] search failed", error);
    return fail("unavailable", 503);
  }
}
