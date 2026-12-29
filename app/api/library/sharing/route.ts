import { auth } from "@/lib/auth";
import { isAuthorName } from "@/lib/library/bank-code";
import { readSharing, setAuthor, setDefault, setOpen } from "@/lib/library/sharing";
import { allowAction } from "@/lib/short-link";
import { NextResponse } from "next/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** 名單最多 10 班各 60 人 */
const isNames = (v: unknown): v is string[] | undefined => v === undefined || (Array.isArray(v) && v.length <= 600 && v.every((name) => typeof name === "string" && name.length <= 40));

/**
 * 切換一份題庫要不要共享 `{ bankId, open, names }`（names 是老師看過、確定可以放的姓名）、
 * 改預設 `{ byDefault }`、改顯示的名字 `{ author }`。回最新的狀態：有沒有真的共享由伺服器決定。
 */
export async function POST(request: Request) {
  try {
    const session = await auth().api.getSession({ headers: request.headers });
    if (!session) return fail("signed out", 401);
    const me = session.user.id;
    if (!(await allowAction("sharing", me))) return fail("too many", 429);
    const body = (await request.json().catch(() => null)) as { userId?: unknown; bankId?: unknown; open?: unknown; names?: unknown; byDefault?: unknown; author?: unknown } | null;
    if (!body) return fail("invalid", 400);
    // 另一個分頁換了帳號：這個分頁按的不是現在這個人的
    if (body.userId !== me) return fail("other account", 409);
    if (isAuthorName(body.author)) await setAuthor(me, body.author);
    else if (typeof body.byDefault === "boolean") await setDefault(me, body.byDefault);
    else if (typeof body.bankId === "string" && typeof body.open === "boolean" && isNames(body.names)) {
      if (!(await setOpen(me, body.bankId, body.open, body.names))) return fail("not found", 404);
    } else return fail("invalid", 400);
    return NextResponse.json(await readSharing(me));
  } catch (error) {
    console.error("[sharing] save failed", error);
    return fail("unavailable", 503);
  }
}
