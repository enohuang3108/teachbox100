import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { isReadable } from "@/lib/lessons/setup";
import type { Lesson } from "@/lib/lessons/library";
import { isSyncRequest, MAX_ITEM_BYTES } from "@/lib/library/items";
import { syncLibrary } from "@/lib/library/server";
import { allowSync } from "@/lib/short-link";
import { NextResponse } from "next/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const MAX_BODY = 2_000_000;

/** 同步題庫、名單與我的課程。用 POST：service worker 會把 /api 的 GET 存起來，登出後名單還會留在裝置上 */
export async function POST(request: Request) {
  try {
    const session = await auth().api.getSession({ headers: request.headers });
    if (!session) return fail("signed out", 401);
    const text = await request.text();
    if (text.length > MAX_BODY) return fail("too large", 413);
    if (!(await allowSync(session.user.id, text.length))) return fail("too many", 429);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return fail("invalid", 400);
    }
    if (!isSyncRequest(body)) return fail("invalid", 400);
    // 另一個分頁換了帳號、這個分頁還拿著上一位的教材：一筆都不能寫進來
    if (body.userId !== null && body.userId !== session.user.id) return fail("other account", 409);
    if (body.changes.some((change) => JSON.stringify(change.data).length > MAX_ITEM_BYTES)) return fail("too large", 413);
    for (const { kind, data } of body.changes) if (kind === "lesson" && data && !(await isReadable(data as Lesson))) return fail("invalid", 400);
    const { id, email, name, image = null } = session.user;
    return NextResponse.json({ user: { id, email, name, image }, ...(await syncLibrary(id, body)) });
  } catch (error) {
    console.error("[library] sync failed", error);
    return fail("unavailable", 503);
  }
}

/** 刪除帳號：登入紀錄、題庫、名單、我的課程跟著一起刪 */
export async function DELETE(request: Request) {
  try {
    const session = await auth().api.getSession({ headers: request.headers });
    if (!session) return fail("signed out", 401);
    await db().query('delete from "user" where id = $1', [session.user.id]);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[library] delete account failed", error);
    return fail("unavailable", 503);
  }
}
