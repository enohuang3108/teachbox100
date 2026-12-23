"use client";

import { HubTemplate } from "@/components/templates/HubTemplate";
import { DrawHub } from "./DrawHub";
import type { DrawVersion } from "./types";

/** 抽籤分類頁 */
export function HubPage({ linkOf, ...version }: DrawVersion) {
  return (
    <HubTemplate hubKey="draw" linkOf={linkOf}>
      <DrawHub linkOf={linkOf} {...version} />
    </HubTemplate>
  );
}
