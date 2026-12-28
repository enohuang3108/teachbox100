import { BANK_REF, bankCodeFrom } from "@/lib/library/bank-code";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

export const metadata: Metadata = { robots: { index: false } };

/** 題庫代碼的連結。這裡不查資料庫，亂猜的網址不會叫醒它；代碼換到 # 後面，才不會送進流量統計 */
export default async function BankLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const code = bankCodeFrom((await params).code);
  if (!code) notFound();
  redirect(`/my/banks#${BANK_REF}${code}`);
}
