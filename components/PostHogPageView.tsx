"use client";

import { pageSettled } from "@/lib/page-settled";
import { redactShare } from "@/lib/redact-share";
import { usePathname, useSearchParams } from "next/navigation";
import type { PostHog } from "posthog-js";
import { Suspense, useEffect } from "react";

const KEY =
  process.env.NODE_ENV === "production"
    ? process.env.NEXT_PUBLIC_POSTHOG_KEY
    : undefined;

let client: Promise<PostHog> | null = null;

/** 統計程式連同附加檔超過 200 KB，等頁面到齊才載，不跟老師要用的東西搶 */
async function load(key: string) {
  await pageSettled;
  const { default: posthog } = await import("posthog-js");
  posthog.init(key, {
    api_host: "/ingest",
    ui_host:
      process.env.NEXT_PUBLIC_POSTHOG_UI_HOST || "https://us.posthog.com",
    before_send: (event) => redactShare(event),
    capture_pageview: false,
    capture_pageleave: true,
    // 點擊與畫面上會有學生姓名：只記換頁，不記點了什麼、不錄影。後台打開也沒用
    autocapture: false,
    capture_dead_clicks: false,
    disable_session_recording: true,
    mask_all_text: true,
    mask_all_element_attributes: true,
  });
  return posthog;
}

function PageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!KEY || !pathname) return;
    const search = searchParams.toString();
    const url = window.origin + pathname + (search && `?${search}`);
    const timestamp = new Date(); // 晚一點才送，時間還是記打開的那一刻
    client ??= load(KEY);
    client
      .then((posthog) =>
        posthog.capture("$pageview", { $current_url: url }, { timestamp }),
      )
      .catch(() => {
        client = null; // 被擋廣告的外掛擋掉，或網路斷了：下次換頁再試
      });
  }, [pathname, searchParams]);

  return null;
}

export const PostHogPageView = () => (
  <Suspense fallback={null}>
    <PageView />
  </Suspense>
);
