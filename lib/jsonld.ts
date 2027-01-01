/**
 * JSON-LD schema utilities
 */

import { appInfo, hubOf, hubs, pages } from "@/app/pages.config";
import { CURRICULUM, pageSeo } from "@/lib/seo-content";
import { topics } from "@/lib/topics";

export interface JsonLdSchema {
  "@context": string;
  "@type": string;
  [key: string]: any;
}

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://teachbox100.com";

export const AUTHOR = {
  name: "Eno Huang",
  github: "https://github.com/enohuang3108",
};
export const REPO_URL = "https://github.com/enohuang3108/teachbox100";

const COMMON_AUDIENCE = [
  {
    "@type": "EducationalAudience",
    "educationalRole": "student",
  },
  {
    "@type": "EducationalAudience",
    "educationalRole": "teacher"
  }
];

/**
 * Generate website schema for the homepage
 */
export function getWebsiteSchema(): JsonLdSchema {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    // Google 搜尋結果上方的網站名稱讀這裡，只放名字
    "name": appInfo.name,
    "alternateName": "TeachBox100",
    "description": appInfo.description,
    "url": BASE_URL,
    "inLanguage": "zh-TW",
    "audience": COMMON_AUDIENCE,
    "mainEntityOfPage": {
      "@type": "EducationalOrganization",
      "name": appInfo.name,
      "description": "台灣互動式教學平台",
      "audience": COMMON_AUDIENCE
    }
  };
}

/**
 * Generate organization schema
 */
export function getOrganizationSchema(): JsonLdSchema {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    "name": appInfo.name,
    "description": appInfo.description,
    "url": BASE_URL,
    "logo": `${BASE_URL}${appInfo.imageSrc}`,
    "inLanguage": "zh-TW",
    "audience": COMMON_AUDIENCE,
    "foundingDate": "2025-04",
    "founder": { "@type": "Person", "name": AUTHOR.name, "url": AUTHOR.github },
    "sameAs": [REPO_URL],
  };
}

/**
 * Generate learning resource schema for game pages
 */
export function getLearningResourceSchema(pageKey: string): JsonLdSchema {
  const page = pages[pageKey];
  const seo = pageSeo[pageKey];
  if (!page) return {} as JsonLdSchema;

  return {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    "name": page.title,
    "description": seo?.description ?? page.slogan,
    "url": `${BASE_URL}${page.path}`,
    "image": `${BASE_URL}${page.imageSrc}`,
    "inLanguage": "zh-TW",
    "isAccessibleForFree": true,
    "interactivityType": "active",
    "educationalLevel": "elementary",
    "educationalUse": "instruction",
    "learningResourceType": "interactive game",
    "teaches": seo?.teaches,
    "dateModified": seo?.updated,
    // 課綱對應：頁面上 UnitSeoSection 有渲染同一份，schema 才不是空口說
    "educationalAlignment": seo?.curriculum?.map((code) => ({
      "@type": "AlignmentObject",
      "alignmentType": "educationalSubject",
      "educationalFramework": "十二年國民基本教育課程綱要 數學領域（108 課綱）",
      "targetName": code,
      "targetDescription": CURRICULUM[code],
    })),
    "audience": COMMON_AUDIENCE,
    "publisher": { "@type": "EducationalOrganization", "name": appInfo.name, "url": BASE_URL },
    "isPartOf": {
      "@type": "WebSite",
      "name": appInfo.name,
      "url": BASE_URL
    }
  };
}

/**
 * Generate breadcrumb list schema.
 * 教材頁若隸屬某個分類頁，會插入中間那一層（首頁 / 認識金錢 / 找零）。
 * 傳入 hub key 時則產生兩層（首頁 / 認識金錢）。
 */
export function getBreadcrumbSchema(pageKey: string): JsonLdSchema {
  const trail = getBreadcrumbTrail(pageKey);
  if (!trail.length) return {} as JsonLdSchema;

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "首頁", "item": BASE_URL },
      ...trail.map((crumb, i) => ({
        "@type": "ListItem",
        "position": i + 2,
        "name": crumb.title,
        "item": `${BASE_URL}${crumb.path}`,
      })),
    ],
  };
}

/** 麵包屑的中間與末端節點，供 schema 與畫面上的 nav 共用，兩者必須一致 */
export function getBreadcrumbTrail(
  pageKey: string,
): { title: string; path: string }[] {
  const hub = hubs[pageKey];
  if (hub) return [{ title: hub.title, path: hub.path }];

  const page = pages[pageKey];
  if (!page) return [];

  const parent = hubOf(pageKey);
  return [
    ...(parent ? [{ title: parent.title, path: parent.path }] : []),
    { title: page.title, path: page.path },
  ];
}

/**
 * Generate collection page schema for a hub.
 * ItemList 讓搜尋引擎知道這頁底下掛了哪些教材，以及建議的先後順序。
 */
export function getHubSchema(hubKey: string): JsonLdSchema {
  const hub = hubs[hubKey];
  if (!hub) return {} as JsonLdSchema;

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": hub.title,
    "url": `${BASE_URL}${hub.path}`,
    "dateModified": pageSeo[hubKey]?.updated,
    "inLanguage": "zh-TW",
    "audience": COMMON_AUDIENCE,
    "isPartOf": {
      "@type": "WebSite",
      "name": appInfo.name,
      "url": BASE_URL,
    },
    "mainEntity": {
      "@type": "ItemList",
      "numberOfItems": hub.children.length,
      "itemListOrder": "https://schema.org/ItemListOrderAscending",
      "itemListElement": hub.children.map((key, i) => ({
        "@type": "ListItem",
        "position": i + 1,
        "name": pages[key].title,
        "url": `${BASE_URL}${pages[key].path}`,
      })),
    },
  };
}

/**
 * Generate FAQ schema for game pages.
 * 只在頁面上真的有渲染出對應問答時才使用 —— 沒有可見內容的 FAQ 結構化資料
 * 違反 Google 的結構化資料準則。
 */
export function getFaqSchema(pageKey: string): JsonLdSchema | null {
  const seo = pageSeo[pageKey];
  if (!seo?.faq?.length) return null;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": seo.faq.map((item) => ({
      "@type": "Question",
      "name": item.q,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": item.a,
      },
    })),
  };
}

/** 主題頁：頁面本身、裡面比較的教具，與麵包屑 */
export function getTopicSchemas(key: string): JsonLdSchema[] {
  const topic = topics[key];
  const url = `${BASE_URL}${topic.path}`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      "name": topic.heading,
      "description": topic.description,
      "url": url,
      "dateModified": topic.updated,
      "inLanguage": "zh-TW",
      "audience": COMMON_AUDIENCE,
      "mainEntity": {
        "@type": "ItemList",
        "itemListElement": topic.tools.map(({ key: unit }, i) => ({
          "@type": "ListItem",
          "position": i + 1,
          "name": pages[unit].title,
          "url": `${BASE_URL}${pages[unit].path}`,
        })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "首頁", "item": BASE_URL },
        { "@type": "ListItem", "position": 2, "name": topic.name, "item": url },
      ],
    },
  ];
}
