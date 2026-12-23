"use client";

import { pages } from "@/app/pages.config";
import { PageTemplate } from "@/components/templates/PageTemplate";
import type { ComponentType } from "react";
import { MoneyGallery, type IntroSceneProps } from "./MoneyGallery";

const page = { ...pages["coin-introduction"], key: "coin-introduction" as const };

/** 沒有題目也沒有設定：一進來就是展場，不用按開始 */
export function IntroPage({ Scene }: { Scene: ComponentType<IntroSceneProps> }) {
  return (
    <PageTemplate page={page} setup={{ open: false, started: true, panel: null, onClose: () => {} }}>
      <MoneyGallery guide={page.guide} Scene={Scene} />
    </PageTemplate>
  );
}
