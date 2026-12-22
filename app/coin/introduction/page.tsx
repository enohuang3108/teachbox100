"use client";

import { pages } from "@/app/pages.config";
import { MoneyGallery } from "@/components/coin-intro/MoneyGallery";
import { PageTemplate } from "@/components/templates/PageTemplate";

const page = { ...pages["coin-introduction"], key: "coin-introduction" as const };

/** 沒有題目也沒有設定：一進來就是展場，不用按開始 */
export default function CoinIntroductionPage() {
  return (
    <PageTemplate page={page} setup={{ open: false, started: true, panel: null, onClose: () => {} }}>
      <MoneyGallery guide={page.guide} />
    </PageTemplate>
  );
}
