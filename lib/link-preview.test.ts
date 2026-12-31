import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { hubs, pages } from "@/app/pages.config";
import { isCrawler, ogImagePath } from "./link-preview";

it.each([
  "facebookexternalhit/1.1;line-poker/1.0",
  "Mozilla/5.0 (compatible; Twitterbot/1.0)",
  "Slackbot-LinkExpanding 1.0",
  "Mozilla/5.0 (compatible; Discordbot/2.0)",
  "WhatsApp/2.23",
  "TelegramBot (like TwitterBot)",
])("抓預覽的：%s", (agent) => expect(isCrawler(agent)).toBe(true));

it.each([
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari Line/14.0.0",
  "Mozilla/5.0 (Linux; Android 13; CUBOT NOTE 50) AppleWebKit/537.36 Chrome/130 Mobile",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140.0 Safari/537.36",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [Pinterest/iOS]",
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile WhatsApp/2.24",
  null,
])("是人，照常轉到單元：%s", (agent) => expect(isCrawler(agent)).toBe(false));

it("每個單元、分類頁與題庫連結都有預覽圖（scripts/og-image.mjs）", () => {
  expect([...Object.keys(pages), ...Object.keys(hubs)].filter((key) => !existsSync(`app${ogImagePath(key)}`))).toEqual([]);
  expect(existsSync(`public${ogImagePath("bank")}`)).toBe(true);
});
