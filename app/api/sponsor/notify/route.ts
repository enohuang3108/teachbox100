import { payuniConfig, readResult } from "@/lib/payuni";
import { failOrder, settleOrder } from "@/lib/sponsor-store";
import { WALL_TAG } from "@/lib/sponsor-wall";
import { revalidateTag } from "next/cache";

/** PAYUNi 的背景通知：有沒有付款以這裡為準。存不進去時回 500，讓對方知道沒收到 */
export async function POST(req: Request) {
  const config = payuniConfig(), form = await req.formData().catch(() => null);
  const result = config && form && readResult(config, form);
  if (!result) return new Response("invalid", { status: 400 });
  if (result.state === "pending") return new Response("OK");
  try {
    if (result.state === "failed") {
      await failOrder(result.orderId);
      return new Response("OK");
    }
    const settled = await settleOrder(result.orderId, result.amount);
    if (settled === "ok") revalidateTag(WALL_TAG);
    else console.error(`[sponsor] notify ${settled}`, result.orderId);
    return new Response("OK");
  } catch (error) {
    console.error("[sponsor] notify failed", result.orderId, error);
    return new Response("error", { status: 500 });
  }
}
