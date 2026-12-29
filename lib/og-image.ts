import { appInfo, hubs, pages } from "@/app/pages.config";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** 貼到 LINE、FB 的預覽圖：scripts/covers/og.mjs 產生。home 是首頁，bank 是題庫代碼的連結 */
export const ogImagePath = (key: string) => `/images/og/${key}.jpg`;
export const OG_SIZE = { width: 1200, height: 630 };

const titleOf = (key: string) => (key === "home" ? appInfo.title : (pages[key] ?? hubs[key]).title);

export const getOgImageMetadata = (key: string) => ({ alt: titleOf(key), size: OG_SIZE, contentType: "image/jpeg" });

export async function generateOgImageResponse(key: string) {
  return new Response(await readFile(join(process.cwd(), "public", ogImagePath(key))), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
