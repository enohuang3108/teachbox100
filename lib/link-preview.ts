import { appInfo, hubs, pages } from "@/app/pages.config";
import type { Metadata } from "next";
import { headers } from "next/headers";

/** 分享縮圖的網址（scripts/og-image.mjs 產生）：單元與分類頁用自己路由那張，bank 是題庫代碼的連結 */
export const ogImagePath = (key: string) => (key === "bank" ? "/images/og/bank.jpg" : `${(pages[key] ?? hubs[key]).path}/opengraph-image.jpg`);
const OG_SIZE = { width: 1200, height: 630 };

/** 替 LINE、FB、Slack 等抓預覽的程式。Cubot 是手機牌子、App 內建瀏覽器只帶 App 名字，都是人 */
const CRAWLER = /(?<!cu)bot|crawler|spider|facebookexternalhit|line-poker|^whatsapp\/|uripreview|embedly/i;
export const isCrawler = (agent: string | null) => !!agent && CRAWLER.test(agent);

/** 來抓預覽的：給它標題和圖就好，不轉走（轉走只會看到單元自己的介紹）。人一律照常轉到單元 */
export const wantsPreview = async () => isCrawler((await headers()).get("user-agent"));

export async function previewMetadata({ title, description, image }: { title: string; description: string; image: string }): Promise<Metadata> {
  // 圖用這次打開的網域：beta 有新圖時正式站還沒有
  const host = (await headers()).get("host");
  const url = host && !host.startsWith("localhost") ? `https://${host}${ogImagePath(image)}` : ogImagePath(image);
  const images = [{ url, ...OG_SIZE, alt: title }];
  return {
    robots: { index: false },
    title: { absolute: title },
    description,
    // 不寫 url：FB 會改抓那個網址
    openGraph: { title, description, images, siteName: appInfo.name, type: "website", locale: "zh_TW" },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
