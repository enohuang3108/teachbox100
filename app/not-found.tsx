import { NoticePage } from "@/components/templates/NoticePage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "找不到頁面",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <NoticePage image="/images/covers/cutout/not-found.webp" title="找不到這一頁" findTools>
      網址可能打錯了，或是連結已經被移除。
    </NoticePage>
  );
}
