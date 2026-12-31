import { auth } from "@/lib/auth";
import { isAuthorName, type Level } from "@/lib/library/bank-code";
import { readSharing, setAuthor, setLevel } from "@/lib/library/sharing";
import { allowAction } from "@/lib/short-link";
import { NextResponse } from "next/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

const LEVELS: unknown[] = ["private", "link", "public"] satisfies Level[];

/**
 * 選一份題庫給誰用 `{ bankId, level }`，或改顯示的名字 `{ author }`。回最新的狀態：有沒有真的打開由伺服器決定。
 */
export async function POST(request: Request) {
  try {
    const session = await auth().api.getSession({ headers: request.headers });
    if (!session) return fail("signed out", 401);
    const me = session.user.id;
    if (!(await allowAction("sharing", me))) return fail("too many", 429);
    const body = (await request.json().catch(() => null)) as { userId?: unknown; bankId?: unknown; level?: unknown; author?: unknown } | null;
    if (!body) return fail("invalid", 400);
    // 另一個分頁換了帳號：這個分頁按的不是現在這個人的
    if (body.userId !== me) return fail("other account", 409);
    if (isAuthorName(body.author)) await setAuthor(me, body.author);
    else if (typeof body.bankId === "string" && LEVELS.includes(body.level)) {
      if (!(await setLevel(me, body.bankId, body.level as Level))) return fail("not found", 404);
    } else return fail("invalid", 400);
    return NextResponse.json(await readSharing(me));
  } catch (error) {
    console.error("[sharing] save failed", error);
    return fail("unavailable", 503);
  }
}
