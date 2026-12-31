import { auth } from "@/lib/auth";
import { closeLink, readLinks, saveLink } from "@/lib/library/links";
import { SHARE_MAX_HASH } from "@/lib/share/codec";
import { decodeFor, encodeFor, isShareUnit } from "@/lib/share/units";
import { actionWait, allowAction } from "@/lib/short-link";
import { NextResponse } from "next/server";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const isShort = (v: unknown): v is string => typeof v === "string" && v !== "" && v.length <= 64;

type Body = { userId?: unknown; lessonId?: unknown; unit?: unknown; hash?: unknown; basis?: unknown } | null;

/** 登入、次數、是不是畫面上那一位，兩個動作都要先過 */
async function begin(request: Request) {
  const session = await auth().api.getSession({ headers: request.headers });
  if (!session) return fail("signed out", 401);
  const me = session.user.id;
  if (!(await allowAction("link", me))) return NextResponse.json({ error: "too many", wait: await actionWait("link", me) }, { status: 429 });
  const body = (await request.json().catch(() => null)) as Body;
  if (!isShort(body?.lessonId)) return fail("invalid", 400);
  // 另一個分頁換了帳號：這個分頁按的不是現在這個人的
  if (body.userId !== me) return fail("other account", 409);
  return { me, body: { ...body, lessonId: body.lessonId } };
}

/** 打開一堂課的分享連結，或把內容換成現在的（網址不變）`{ userId, lessonId, unit, hash, basis }`。回全部課程的連結 */
export async function POST(request: Request) {
  try {
    const ready = await begin(request);
    if (ready instanceof Response) return ready;
    const { me, body } = ready;
    const { unit, hash, basis } = body;
    if (!isShareUnit(unit) || typeof hash !== "string" || !isShort(basis)) return fail("invalid", 400);
    if (hash.length > SHARE_MAX_HASH) return fail("too large", 413);
    const setup = await decodeFor(unit, hash);
    if (!setup) return fail("invalid", 400);
    const clean = await encodeFor(unit, setup);
    if (clean.length > SHARE_MAX_HASH) return fail("too large", 413);
    if (!(await saveLink(me, body.lessonId, unit, clean, basis))) return fail("not found", 404);
    return NextResponse.json(await readLinks(me));
  } catch (error) {
    console.error("[links] save failed", error);
    return fail("unavailable", 503);
  }
}

/** 收回：馬上打不開 */
export async function DELETE(request: Request) {
  try {
    const ready = await begin(request);
    if (ready instanceof Response) return ready;
    await closeLink(ready.me, ready.body.lessonId);
    return NextResponse.json(await readLinks(ready.me));
  } catch (error) {
    console.error("[links] close failed", error);
    return fail("unavailable", 503);
  }
}
