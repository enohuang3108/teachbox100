import { pages } from "@/app/pages.config";
import { previewMetadata, wantsPreview } from "@/lib/link-preview";
import { decodeFor, isShareUnit, questionsIn, sharePath } from "@/lib/share/units";
import { SHARE_REF } from "@/lib/share/short-code";
import { readShare } from "@/lib/shares";
import { allowShareRead, extendShortLink } from "@/lib/short-link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

/** 標題是題庫名稱與單元。名單、隊名不放：預覽會留在別人的聊天室裡 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!/^[A-Za-z0-9]{8}$/.test(id) || !(await wantsPreview())) return { robots: { index: false } };
  const share = await readShare(id).catch(() => null);
  if (!share || !isShareUnit(share.unit)) return { robots: { index: false } };
  const setup = (await decodeFor(share.unit, share.hash).catch(() => null)) as object | null;
  const bank = setup && questionsIn(setup);
  const unit = pages[share.unit].title;
  return previewMetadata({
    title: bank?.questions ? `${bank.title || "自訂題庫"}｜${unit}` : `${unit}｜分享給你的課程`,
    description: `${bank?.questions ? `${bank.questions.length} 題。` : ""}打開就帶入設定，按開始就能上課。`,
    image: share.unit,
  });
}

const UNAVAILABLE = "unavailable";
const CLOSED = "closed";

export default async function ShortLinkPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (id === UNAVAILABLE) return <Notice title="分享連結暫時打不開">連結沒有壞，請過幾分鐘再打開一次。</Notice>;
  if (id === CLOSED) return <Notice title="這個連結已經不能用了">對方停止分享，或是連結過期了。請對方再給你一個新的。</Notice>;
  if (!/^[A-Za-z0-9]{8}$/.test(id)) notFound();
  // 隨機亂試代碼每次都會叫醒資料庫
  if (!(await allowShareRead((await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "local"))) redirect(`/s/${UNAVAILABLE}`);
  let share: Awaited<ReturnType<typeof readShare>>;
  try {
    share = await readShare(id);
  } catch (error) {
    // 連結可能還有效，只是資料庫暫時連不上：別講成「找不到」
    console.error("[share] read failed", error);
    // 換到沒有代碼的網址再顯示，統計與錄影才不會記到代碼
    redirect(`/s/${UNAVAILABLE}`);
  }
  // 停止分享、過期、打錯都會到這裡。換到沒有代碼的網址，也別說成網站的頁面搬家
  if (!share || !isShareUnit(share.unit)) redirect(`/s/${CLOSED}`);
  if (await wantsPreview())
    return (
      <main>
        <a href={sharePath(share.unit)}>{pages[share.unit].title}</a>
      </main>
    );
  await extendShortLink(id, share.expiresAt).catch((error) => console.error("[share] extend failed", error));
  // 代碼放 # 後面：拿到它就看得到名單，不能跟著網址送進流量統計
  redirect(`${sharePath(share.unit)}#${SHARE_REF}${id}`);
}

function Notice({ title, children }: { title: string; children: string }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col items-center justify-center gap-4 px-5 text-center">
      <Image src="/images/covers/cutout/lesson-plan.webp" alt="" width={320} height={240} priority className="h-auto w-56" />
      <h1 className="text-h1 text-ink">{title}</h1>
      <p className="text-body-lg text-muted-foreground">{children}</p>
      <Link href="/" className="bg-ink text-paper mt-4 inline-flex h-12 items-center rounded-full px-6 text-base font-extrabold">
        回首頁
      </Link>
    </main>
  );
}
