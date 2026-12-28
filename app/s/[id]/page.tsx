import { isShareUnit, sharePath } from "@/lib/share/units";
import { SHARE_REF } from "@/lib/share/short-code";
import { readShare } from "@/lib/shares";
import { extendShortLink } from "@/lib/short-link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

export const metadata: Metadata = { robots: { index: false } };

const UNAVAILABLE = "unavailable";

export default async function ShortLinkPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (id === UNAVAILABLE) return <Unavailable />;
  if (!/^[A-Za-z0-9]{8}$/.test(id)) notFound();
  let share: Awaited<ReturnType<typeof readShare>>;
  try {
    share = await readShare(id);
  } catch (error) {
    // 連結可能還有效，只是資料庫暫時連不上：別講成「找不到」
    console.error("[share] read failed", error);
    // 換到沒有代碼的網址再顯示，統計與錄影才不會記到代碼
    redirect(`/s/${UNAVAILABLE}`);
  }
  if (!share || !isShareUnit(share.unit)) notFound();
  await extendShortLink(id, share.expiresAt).catch((error) => console.error("[share] extend failed", error));
  // 代碼放 # 後面：拿到它就看得到名單，不能跟著網址送進流量統計
  redirect(`${sharePath(share.unit)}#${SHARE_REF}${id}`);
}

function Unavailable() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col items-center justify-center gap-4 px-5 text-center">
      <h1 className="text-h1 text-ink">分享連結暫時打不開</h1>
      <p className="text-body-lg text-muted-foreground">
        連結沒有壞，請過幾分鐘再打開一次。
      </p>
    </main>
  );
}
