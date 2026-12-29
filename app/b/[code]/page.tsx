import { previewMetadata, wantsPreview } from "@/lib/link-preview";
import { BANK_REF, bankCodeFrom } from "@/lib/library/bank-code";
import { notFound, redirect } from "next/navigation";

export const generateMetadata = () => previewMetadata({ title: "老師分享了一份題庫給你", description: "打開就能加入你的題庫，各個遊戲都能用。", image: "bank" });

/** 題庫代碼的連結。這裡不查資料庫，亂猜的網址不會叫醒它；代碼換到 # 後面，才不會送進流量統計 */
export default async function BankLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const code = bankCodeFrom((await params).code);
  if (!code) notFound();
  // 預覽不寫是哪一份：要查資料庫才知道
  if (await wantsPreview()) return <main>老師分享了一份題庫給你</main>;
  redirect(`/my/banks#${BANK_REF}${code}`);
}
