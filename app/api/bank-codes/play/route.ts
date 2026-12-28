import { digest } from "@/lib/crypt";
import { isBankCode, type PlayRequest } from "@/lib/library/bank-code";
import { joinedId } from "@/lib/library/joined-id";
import { playerFrom } from "@/lib/library/plays";
import { isShared } from "@/lib/library/sharing";
import { addPlay, allowPlay, clientKey, firstPlay } from "@/lib/short-link";

const done = () => new Response(null, { status: 204 });

/**
 * 用共享中的題庫開始了一局。畫面不等結果，所以算不算都回 204；數字只在這裡加一，不收別人說的。
 * 只留短期、雜湊過的來源用來擋重複，不記是誰玩的。
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Partial<PlayRequest> | null;
    if (!isBankCode(body?.code)) return new Response(null, { status: 400 });
    const me = playerFrom(body.player);
    const id = joinedId(body.code);
    // 加入過的有對得上的 id，玩自己的有通行證；兩個都沒有就是亂送的，不用連 Redis
    if (body.id !== id && !me) return new Response(null, { status: 400 });
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
    const source = digest(me ? `play:user:${me}` : `play:ip:${clientKey(ip)}`).toString("hex").slice(0, 24);
    if ((await firstPlay(source, id)) && (await allowPlay(source)) && (await isShared(body.code))) await addPlay(id);
  } catch (error) {
    console.error("[plays] count failed", error);
  }
  return done();
}
