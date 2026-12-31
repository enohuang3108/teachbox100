import { pages } from "@/app/pages.config";
import { decodeFor, isShareUnit } from "@/lib/share/units";
import { allowShareRead } from "@/lib/short-link";
import { readShare } from "@/lib/shares";
import { NextResponse } from "next/server";

/** 單元頁拿設定；首頁「使用分享連結」也用它先顯示是哪個遊戲、哪份題庫 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[A-Za-z0-9]{8}$/.test(id)) {
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  }
  if (!(await allowShareRead(req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local"))) {
    return NextResponse.json({ error: "too many" }, { status: 429 });
  }
  let share: Awaited<ReturnType<typeof readShare>>;
  try {
    share = await readShare(id);
  } catch (error) {
    console.error("[share] read failed", error);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
  if (!share || !isShareUnit(share.unit)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  const { unit, hash, expiresAt } = share;
  const setup = await decodeFor(unit, hash);
  if (!setup) return NextResponse.json({ error: "not found" }, { status: 404 });

  // 出題遊戲的題目放在 bank（大富翁叫 questions），null 代表示範題庫
  const s = setup as { bank?: unknown; questions?: unknown; title?: string };
  const hasBank = "bank" in s || "questions" in s;
  const custom = s.bank ?? s.questions;
  return NextResponse.json({
    unit,
    hash,
    expiresAt,
    game: pages[unit].title,
    ...(hasBank && { bank: custom ? s.title || "自訂題庫" : "示範題庫" }),
  });
}
