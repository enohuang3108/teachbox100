"use client";

import { pages } from "@/app/pages.config";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { MoneyGallery, type IntroSceneProps } from "./MoneyGallery";

const page = { ...pages["coin-introduction"], key: "coin-introduction" as const };

/** 照片一直沒到齊（網路很慢、檔案抓不到）時，最多等這麼久就放音樂 */
const PHOTOS_MAX_MS = 15_000;

/** 沒有題目也沒有設定：一進來就是展場，不用按開始 */
export function IntroPage({ Scene }: { Scene: ComponentType<IntroSceneProps> }) {
  // 音樂 600 KB，跟錢的照片同時抓會讓照片晚到
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  useEffect(() => {
    const timer = window.setTimeout(onReady, PHOTOS_MAX_MS);
    return () => window.clearTimeout(timer);
  }, [onReady]);

  return (
    <PageTemplate page={page} holdMusic={!ready} setup={{ open: false, started: true, panel: null, onClose: () => {} }}>
      <MoneyGallery guide={page.guide} Scene={Scene} onReady={onReady} />
    </PageTemplate>
  );
}
