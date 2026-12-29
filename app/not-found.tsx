import { NOTICE_PRIMARY, NOTICE_SECONDARY, NoticePage } from "@/components/templates/NoticePage";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "找不到頁面",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <NoticePage
      image="/images/covers/cutout/not-found.webp"
      title="找不到這一頁"
      actions={
        <>
          <Link href="/" className={NOTICE_PRIMARY}>
            回首頁
          </Link>
          <Link href="/#games" className={NOTICE_SECONDARY}>
            找教具
          </Link>
        </>
      }
    >
      網址可能打錯了，或是連結已經被移除。
    </NoticePage>
  );
}
