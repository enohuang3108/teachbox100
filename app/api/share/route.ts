import { SHARE_MAX_HASH } from "@/lib/share/codec";
import { decodeFor, encodeFor, isShareUnit } from "@/lib/share/units";
import { createShare, findShare } from "@/lib/shares";
import { allowRequest, allowWrite, requestWait } from "@/lib/short-link";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const body = (await req.json().catch(() => null)) as {
    unit?: unknown;
    hash?: unknown;
  } | null;
  const { unit, hash } = body ?? {};

  if (!isShareUnit(unit) || typeof hash !== "string") {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  if (hash.length > SHARE_MAX_HASH) {
    return NextResponse.json({ error: "too large" }, { status: 413 });
  }
  try {
    // 解壓與編碼都花 CPU，先算次數再做
    if (!(await allowRequest(ip))) {
      return NextResponse.json({ error: "minute", wait: await requestWait(ip) }, { status: 429 });
    }
    const setup = await decodeFor(unit, hash);
    if (!setup) {
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    // 重新編碼成伺服器的版本，同一份設定才會得到同一個 id；大小也以這份為準
    const clean = await encodeFor(unit, setup);
    if (clean.length > SHARE_MAX_HASH) {
      return NextResponse.json({ error: "too large" }, { status: 413 });
    }
    const known = await findShare(unit, clean);
    if (known) return NextResponse.json(known);
    if (!(await allowWrite(ip, clean.length))) {
      return NextResponse.json({ error: "day" }, { status: 429 });
    }
    return NextResponse.json(await createShare(unit, clean));
  } catch (error) {
    console.error("[share] create failed", error);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
