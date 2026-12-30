import { auth } from "@/lib/auth";
import { isReadable } from "@/lib/lessons/setup";
import type { Lesson } from "@/lib/lessons/library";
import { bytesOf, isSyncRequest, MAX_ITEM_BYTES } from "@/lib/library/items";
import { dropDeleted, readLinks } from "@/lib/library/links";
import { addMine } from "@/lib/library/plays";
import { syncLibrary } from "@/lib/library/server";
import { deleteUser, forgetShared, readSharing, settleChanges, syncPrefs } from "@/lib/library/sharing";
import type { Settled } from "@/lib/library/settle";
import { allowSync } from "@/lib/short-link";
import { NextResponse } from "next/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const MAX_BODY = 2_000_000;

/** 同步題庫、名單與課程。用 POST：service worker 會把 /api 的 GET 存起來，登出後名單還會留在裝置上 */
export async function POST(request: Request) {
  try {
    // 延長登入的 cookie 在 headers 裡，要自己帶回去；不帶的話天天用也會過期
    const { response: session, headers: renewed } = await auth().api.getSession({ headers: request.headers, returnHeaders: true });
    if (!session) return fail("signed out", 401);
    const text = await request.text();
    if (text.length > MAX_BODY) return fail("too large", 413);
    if (!(await allowSync(session.user.id, Buffer.byteLength(text)))) return fail("too many", 429);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return fail("invalid", 400);
    }
    if (!isSyncRequest(body)) return fail("invalid", 400);
    // 另一個分頁換了帳號、這個分頁還拿著上一位的教材：一筆都不能寫進來
    if (body.userId !== null && body.userId !== session.user.id) return fail("other account", 409);
    if (body.changes.some((change) => bytesOf(change.data) > MAX_ITEM_BYTES)) return fail("too large", 413);
    for (const { kind, data } of body.changes) if (kind === "lesson" && data && !(await isReadable(data as Lesson))) return fail("invalid", 400);
    const { id, email, name, image = null } = session.user;
    const renew = (res: NextResponse) => {
      for (const cookie of renewed?.getSetCookie() ?? []) res.headers.append("set-cookie", cookie);
      return res;
    };
    // 只問「現在是誰」：教材用不到，不整份解開再送
    if (!body.userId) return renew(NextResponse.json({ user: { id, email, name, image }, items: [], cursor: 0, more: false, rejected: [], ...(await syncPrefs(id, body)) }));
    let settled: Settled = { codes: [], listed: false };
    let takenDown: string[] = [];
    const synced = await syncLibrary(id, body, async (query) => {
      await dropDeleted(query, id, body.changes.filter((c) => c.kind === "lesson" && !c.data).map((c) => c.id));
      ({ settled, dropped: takenDown } = await settleChanges(query, id, body.changes));
      if (body.plays) await addMine(query, id, body.plays);
      return takenDown.map((bank) => ({ kind: "bank" as const, id: bank }));
    });
    await forgetShared(settled);
    return renew(NextResponse.json({ user: { id, email, name, image }, ...synced, takenDown, sharing: await readSharing(id), links: await readLinks(id), ...(await syncPrefs(id, body)) }));
  } catch (error) {
    console.error("[library] sync failed", error);
    return fail("unavailable", 503);
  }
}

/** 刪除帳號：登入紀錄、題庫、名單、課程、題庫代碼跟著一起刪 */
export async function DELETE(request: Request) {
  try {
    const session = await auth().api.getSession({ headers: request.headers });
    if (!session) return fail("signed out", 401);
    const body = (await request.json().catch(() => null)) as { userId?: unknown } | null;
    // 另一個分頁換了帳號：畫面上問的是上一位，不能刪掉現在這一位
    if (body?.userId !== session.user.id) return fail("other account", 409);
    await deleteUser(session.user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[library] delete account failed", error);
    return fail("unavailable", 503);
  }
}
