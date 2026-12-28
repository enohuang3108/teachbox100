import { isPublicSearch } from "@/lib/library/public";
import { searchPublic } from "@/lib/library/public-server";
import { allowSearch } from "@/lib/short-link";
import { NextResponse } from "next/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** 找共享題庫，不用登入。用 POST：service worker 會把 /api 的 GET 存一天，收回的還會一直列著 */
export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  try {
    if (!(await allowSearch(ip))) return fail("too many", 429);
    const body: unknown = await request.json().catch(() => null);
    if (!isPublicSearch(body)) return fail("invalid", 400);
    return NextResponse.json(await searchPublic(body));
  } catch (error) {
    console.error("[public-banks] search failed", error);
    return fail("unavailable", 503);
  }
}
