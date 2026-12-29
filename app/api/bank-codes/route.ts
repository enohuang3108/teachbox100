import { isBankCode, PREVIEW_PAGE, type FollowRequest } from "@/lib/library/bank-code";
import { NotCached } from "@/lib/library/cached";
import { followBanks, readBank } from "@/lib/library/sharing";
import { MAX_BANKS } from "@/lib/questions/library";
import { allowCodeRead, allowGuess, refundGuess } from "@/lib/short-link";
import { NextResponse } from "next/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

const isFollow = (v: { banks?: unknown }): v is FollowRequest =>
  Array.isArray(v.banks) && v.banks.length <= MAX_BANKS && v.banks.every((b) => typeof b?.id === "string" && isBankCode(b.code) && Number.isSafeInteger(b.version));

/**
 * 用代碼讀題庫，不用登入。`{ code }` 查一份，加 `from` 只給從那題開始的一批，`{ banks }` 問加入過的有沒有新的。
 * 用 POST：service worker 會把 /api 的 GET 存一天，作者改了也拿不到；代碼也不會留在網址裡。
 */
export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  try {
    if (!(await allowCodeRead(ip))) return fail("too many", 429);
    const body = (await request.json().catch(() => null)) as { code?: unknown; from?: unknown; banks?: unknown } | null;
    if (body && isFollow(body)) return NextResponse.json(await followBanks(body.banks));
    if (!isBankCode(body?.code)) return fail("invalid", 400);
    const from = body.from as number | undefined;
    if (from !== undefined && !(Number.isSafeInteger(from) && from >= 0)) return fail("invalid", 400);
    const guess = await allowGuess(ip);
    if (guess === "no") return fail("too many", 429);
    const bank = await readBank(body.code, guess === "cached");
    if (bank === "closed") return fail("not found", 404);
    await refundGuess(ip);
    if (bank === "removed") return fail("removed", 410);
    // 整份在快取裡，切一段給預覽；加入時才要整份
    if (from !== undefined) return NextResponse.json({ ...bank, questions: bank.questions.slice(from, from + PREVIEW_PAGE), total: bank.questions.length });
    return NextResponse.json(bank);
  } catch (error) {
    // 全站猜錯太多次，這個代碼又不在快取裡：先不查
    if (error instanceof NotCached) return fail("too many", 429);
    console.error("[bank-codes] read failed", error);
    return fail("unavailable", 503);
  }
}
