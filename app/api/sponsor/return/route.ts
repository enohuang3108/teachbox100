import { payuniConfig, readResult } from "@/lib/payuni";
import { settleOrder } from "@/lib/sponsor-store";
import { WALL_TAG } from "@/lib/sponsor-wall";
import { revalidateTag } from "next/cache";

// 303：把 PAYUNi 送來的 POST 換成一般的開頁
const go = (path: string) => new Response(null, { status: 303, headers: { Location: path } });

/** 付完款，瀏覽器帶著結果回來。結果一樣有簽章，所以背景通知還沒到也可以先記 */
export async function POST(req: Request) {
  const config = payuniConfig(), form = await req.formData().catch(() => null);
  const result = config && form && readResult(config, form);
  if (!result || result.state === "failed") return go("/sponsor?status=failed");
  if (result.state === "paid") {
    try {
      const settled = await settleOrder(result.orderId, result.amount);
      if (settled === "ok") revalidateTag(WALL_TAG);
      else console.error(`[sponsor] return ${settled}`, result.orderId);
    } catch (error) {
      // 錢已經付了：照樣到感謝頁，那邊會顯示確認中，等背景通知補上
      console.error("[sponsor] return failed", result.orderId, error);
    }
  }
  return go(`/sponsor/thanks?order=${encodeURIComponent(result.orderId)}`);
}

export const GET = () => go("/sponsor");
