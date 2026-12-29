import { checkoutForm, payuniConfig } from "@/lib/payuni";
import { cleanName, parseCups } from "@/lib/sponsor";
import { allowCheckout, createOrder } from "@/lib/sponsor-store";
import { NextResponse } from "next/server";

/** 建一筆訂單，回傳要送去 PAYUNi 的表單。金額由伺服器照杯數算，不收前端給的 */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  const body = (await req.json().catch(() => null)) as { cups?: unknown; name?: unknown } | null;
  const cups = parseCups(body?.cups);
  if (!cups) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const config = payuniConfig();
  if (!config) {
    console.error("[sponsor] PAYUNI_* 沒有設定");
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
  try {
    if (!(await allowCheckout(ip))) return NextResponse.json({ error: "rate limited" }, { status: 429 });
    const order = await createOrder(cups, cleanName(body?.name));
    return NextResponse.json(checkoutForm(config, { ...order, desc: `買杯咖啡支持專案 ${cups} 杯` }, new URL(req.url).origin));
  } catch (error) {
    console.error("[sponsor] checkout failed", error);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
