import { auth } from "@/lib/auth";
import { isBankCode } from "@/lib/library/bank-code";
import { isNote, isReason } from "@/lib/library/public";
import { report } from "@/lib/library/public-server";
import { allowAction } from "@/lib/short-link";
import { NextResponse } from "next/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** 檢舉共享題庫裡的一份 `{ code, reason, note }`。要登入，才數得出是幾個不同的人 */
export async function POST(request: Request) {
  try {
    const session = await auth().api.getSession({ headers: request.headers });
    if (!session) return fail("signed out", 401);
    if (!(await allowAction("report", session.user.id))) return fail("too many", 429);
    const body = (await request.json().catch(() => null)) as { code?: unknown; reason?: unknown; note?: unknown } | null;
    if (!isBankCode(body?.code) || !isReason(body.reason) || !isNote(body.note)) return fail("invalid", 400);
    const result = await report(session.user.id, body.code, body.reason, body.note);
    if (result !== "ok") return fail(result, result === "missing" ? 404 : 403);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[public-banks] report failed", error);
    return fail("unavailable", 503);
  }
}
