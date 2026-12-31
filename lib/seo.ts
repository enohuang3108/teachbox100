import { appInfo, hubs, pages } from "@/app/pages.config";
import { pageSeo } from "@/lib/seo-content";
import type { Metadata } from "next";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://teachbox100.com";

/**
 * 只有正式站可以進索引。beta 站與 Vercel preview 內容跟正式站幾乎一樣，
 * 放著不擋會被當成第二個網站，分掉正式站的排名訊號。
 */
export const INDEXABLE =
  SITE_URL === "https://teachbox100.com" &&
  process.env.VERCEL_ENV !== "preview";

/**
 * 產生單一教材頁的 metadata。
 * 站名後綴由 root layout 的 title.template 補上，這裡只給頁面自己的標題。
 * og:image 由各路由的 opengraph-image.jpg 自動掛上（scripts/og-image.mjs 產生），不需在此指定。
 */
export function buildMetadata(pageKey: string): Metadata {
  const seo = pageSeo[pageKey];
  // 分類頁不在 pages 裡，退而查 hubs
  const path = (pages[pageKey] ?? hubs[pageKey]).path;

  return {
    title: seo.title,
    description: seo.description,
    alternates: { canonical: path },
    openGraph: {
      title: `${seo.title} | ${appInfo.name}`,
      description: seo.description,
      url: path,
      siteName: appInfo.name,
      type: "website",
      locale: "zh_TW",
    },
    twitter: {
      card: "summary_large_image",
      title: `${seo.title} | ${appInfo.name}`,
      description: seo.description,
    },
  };
}

/**
 * 不是單元的頁（關於、贊助、學生加入）。openGraph 與 twitter 要自己寫，
 * 沒寫會沿用 root layout 的，貼連結時就變成首頁的標題。
 * 縮圖不會沿用首頁的：路由或上一層單元要有 opengraph-image.jpg（scripts/og-image.mjs）。
 */
export function plainMetadata({ title, description, path, robots }: { title: string; description: string; path: string; robots?: Metadata["robots"] }): Metadata {
  const shared = { title: `${title} | ${appInfo.name}`, description };
  return {
    title,
    description,
    alternates: { canonical: path },
    ...(robots && { robots }),
    openGraph: { ...shared, url: path, siteName: appInfo.name, type: "website", locale: "zh_TW" },
    twitter: { card: "summary_large_image", ...shared },
  };
}
