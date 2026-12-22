"use client";

import { hubs, pages } from "@/app/pages.config";
import { PageTitleBar } from "@/components/molecules/PageTitleBar";
import { UnitFont } from "@/components/templates/UnitFont";
import { UnitHelp } from "@/components/organisms/UnitHelp";
import { getBreadcrumbSchema, getBreadcrumbTrail, getFaqSchema, getHubSchema } from "@/lib/jsonld";
import { DrawHub } from "./DrawHub";
import type { DrawVersion } from "./types";

const HUB_KEY = "draw";
const hub = hubs[HUB_KEY];

/** 抽籤分類頁 */
export function HubPage({ linkOf = (path) => path, ...version }: DrawVersion) {
  const units = hub.children.map((key) => ({ path: linkOf(pages[key].path), title: pages[key].title }));
  return (
    <>
      <UnitFont />
      {[getHubSchema(HUB_KEY), getBreadcrumbSchema(HUB_KEY), getFaqSchema(HUB_KEY)].map((schema, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}
      <PageTitleBar
        trail={getBreadcrumbTrail(HUB_KEY).map((crumb) => ({ ...crumb, path: linkOf(crumb.path) }))}
        siblings={units}
        asHeading={false}
        card
        actions={<UnitHelp pageKey={HUB_KEY} page={hub} />}
      />
      <DrawHub linkOf={linkOf} {...version} />
    </>
  );
}
