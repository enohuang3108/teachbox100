import { NoticePage } from "@/components/templates/NoticePage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "找不到頁面",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <NoticePage image="/images/covers/cutout/memory.webp" title="找不到這一頁" findTools>
      網址可能打錯了，或這個頁面已經拿掉。
    </NoticePage>
  );
}
