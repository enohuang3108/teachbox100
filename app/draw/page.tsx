import { hubs, pages } from "@/app/pages.config";
import { DrawHub } from "@/components/draw/DrawHub";
import { PageTitleBar } from "@/components/molecules/PageTitleBar";
import { UnitFont } from "@/components/templates/UnitFont";
import { UnitHelp } from "@/components/organisms/UnitHelp";
import { getBreadcrumbSchema, getBreadcrumbTrail, getFaqSchema, getHubSchema } from "@/lib/jsonld";
import { buildMetadata } from "@/lib/seo";
import type { Metadata } from "next";

export const metadata: Metadata = buildMetadata("draw");

const HUB_KEY = "draw";
const hub = hubs[HUB_KEY];
// 一番賞、爬格子、骰子還沒有島上的模型，從麵包屑的選單與「?」進去
const units = hub.children.map((key) => ({ path: pages[key].path, title: pages[key].title }));

export default function DrawHubPage() {
  return (
    <>
      <UnitFont />
      {[getHubSchema(HUB_KEY), getBreadcrumbSchema(HUB_KEY), getFaqSchema(HUB_KEY)].map((schema, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}
      <PageTitleBar
        trail={getBreadcrumbTrail(HUB_KEY)}
        siblings={units}
        asHeading={false}
        card
        actions={<UnitHelp pageKey={HUB_KEY} page={hub} />}
      />
      <DrawHub />
    </>
  );
}
