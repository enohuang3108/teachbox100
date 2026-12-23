"use client";

import { hubs, pages } from "@/app/pages.config";
import { PageTitleBar } from "@/components/molecules/PageTitleBar";
import { UnitHelp } from "@/components/organisms/UnitHelp";
import { UnitFont } from "@/components/templates/UnitFont";
import { getBreadcrumbSchema, getBreadcrumbTrail, getFaqSchema, getHubSchema } from "@/lib/jsonld";
import type { ReactNode } from "react";

/** 分類頁的外殼：結構化資料、浮在場景上的頂列、「?」裡的說明（文字在伺服器的 HTML 裡）。內容自己鋪滿，h1 也由內容給 */
export function HubTemplate({ hubKey, linkOf = (path) => path, children }: { hubKey: string; linkOf?: (path: string) => string; children: ReactNode }) {
  const hub = hubs[hubKey];
  return (
    <>
      <UnitFont />
      {[getHubSchema(hubKey), getBreadcrumbSchema(hubKey), getFaqSchema(hubKey)].map((schema, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}
      <PageTitleBar
        trail={getBreadcrumbTrail(hubKey).map((crumb) => ({ ...crumb, path: linkOf(crumb.path) }))}
        siblings={hub.children.map((key) => ({ path: linkOf(pages[key].path), title: pages[key].title }))}
        asHeading={false}
        card
        actions={<UnitHelp pageKey={hubKey} page={hub} />}
      />
      {children}
    </>
  );
}
