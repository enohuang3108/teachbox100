import { hubs, pages } from "@/app/pages.config";
import { SITE_URL } from "@/lib/seo";
import { pageSeo } from "@/lib/seo-content";
import { topics } from "@/lib/topics";
import { MetadataRoute } from "next";

// 教材與分類頁的日期寫在 lib/seo-content.ts 的 updated，跟文案放在一起。
// 用 new Date() 會讓每次爬取都宣稱「剛更新」，是假訊號，反而降低 lastmod 的可信度。
const HOME_UPDATED = "2026-12-30";
const ABOUT_UPDATED = "2026-12-29";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: HOME_UPDATED,
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: ABOUT_UPDATED,
      changeFrequency: "yearly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/privacy`,
      lastModified: "2026-12-28",
      changeFrequency: "yearly",
      priority: 0.2,
    },
    ...Object.values(topics).map((topic) => ({
      url: `${SITE_URL}${topic.path}`,
      lastModified: topic.updated,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...Object.entries(hubs).map(([key, hub]) => ({
      url: `${SITE_URL}${hub.path}`,
      lastModified: pageSeo[key].updated,
      changeFrequency: "monthly" as const,
      priority: 0.9,
    })),
    ...Object.entries(pages).map(([key, page]) => ({
      url: `${SITE_URL}${page.path}`,
      lastModified: pageSeo[key].updated,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];
}
