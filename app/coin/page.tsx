import { hubs, pages } from "@/app/pages.config";
import { PageDecor } from "@/components/atoms/PageDecor";
import { PageTitleBar } from "@/components/molecules/PageTitleBar";
import { UnitFont } from "@/components/templates/UnitFont";
import {
  getBreadcrumbSchema,
  getBreadcrumbTrail,
  getFaqSchema,
  getHubSchema,
} from "@/lib/jsonld";
import { getCoverPresentation } from "@/lib/cover-presentation";
import { buildMetadata } from "@/lib/seo";
import { getUnitIllustrationSrc } from "@/lib/unit-illustration";
import { pageSeo } from "@/lib/seo-content";
import type { Metadata } from "next";
import { Link } from "next-view-transitions";
import Image from "next/image";

export const metadata: Metadata = buildMetadata("coin");

const HUB_KEY = "coin";

export default function CoinHubPage() {
  const hub = hubs[HUB_KEY];
  const seo = pageSeo[HUB_KEY];
  const steps = seo.steps ?? [];

  return (
    <>
      <UnitFont />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(getHubSchema(HUB_KEY)) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(getBreadcrumbSchema(HUB_KEY)),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(getFaqSchema(HUB_KEY)),
        }}
      />

      {/* 麵包屑跟教材頁走同一條列；asHeading 關掉，h1 留給內文的大標 */}
      <PageTitleBar trail={getBreadcrumbTrail(HUB_KEY)} siblings={[]} asHeading={false} />

      <main className="relative min-h-screen">
        <PageDecor />

        <div className="mx-auto w-full max-w-4xl px-5 pt-8 pb-20 md:px-8">
          <h1 className="font-display text-ink text-hero">
            {hub.title}
          </h1>
          <p className="text-muted-foreground mt-5 text-lg leading-[1.85]">
            {hub.intro}
          </p>

          {/* 這串順序本身就是這頁最有價值的內容 —— 子頁各自為政，只有這裡說得出先後 */}
          <h2 className="font-display text-ink mt-14 text-2xl font-extrabold">
            建議的學習順序
          </h2>
          <ol className="mt-6 flex flex-col gap-4">
            {steps.map((step, i) => {
              const page = pages[step.pageKey];
              const src = getUnitIllustrationSrc(page);
              const cover = getCoverPresentation(src);
              return (
                <li key={step.pageKey}>
                  <Link
                    href={page.path}
                    prefetch={true}
                    className="bg-card group flex gap-4 rounded-[1.25rem] p-3 ring-1 ring-black/[0.06] transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-[2px] hover:shadow-[0_8px_24px_-6px_rgb(2_13_21/0.14)] active:scale-[0.99]"
                  >
                    <div
                      className={`relative hidden aspect-[4/3] w-40 shrink-0 overflow-hidden rounded-[0.875rem] sm:block ${cover.imageContainerClassName}`}
                    >
                      <Image
                        fill
                        src={src}
                        blurDataURL={
                          cover.placeholder === "blur"
                            ? page.blurDataURL
                            : undefined
                        }
                        placeholder={cover.placeholder}
                        sizes="160px"
                        alt=""
                        className={cover.imageClassName}
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-center py-1 pr-2">
                      <div className="flex items-baseline gap-2.5">
                        <span className="bg-sand text-ink-soft flex size-6 shrink-0 items-center justify-center self-center rounded-full text-xs font-bold">
                          {i + 1}
                        </span>
                        <h3 className="font-display text-card-foreground text-xl leading-snug font-bold">
                          {page.title}
                        </h3>
                      </div>
                      <p className="text-muted-foreground mt-2 text-sm leading-[1.8]">
                        {step.note}
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ol>

          <h2 className="font-display text-ink mt-14 text-2xl font-extrabold">
            常見問題
          </h2>
          <div className="mt-4 flex flex-col gap-2">
            {seo.faq.map((item) => (
              <details
                key={item.q}
                className="bg-paper-warm border-ink/10 rounded-2xl border px-5 py-4"
              >
                <summary className="text-ink cursor-pointer font-semibold">
                  {item.q}
                </summary>
                <p className="text-muted-foreground mt-3 text-base leading-[1.9]">
                  {item.a}
                </p>
              </details>
            ))}
          </div>

          <h2 className="font-display text-ink mt-14 text-2xl font-extrabold">
            其他主題
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2.5">
            {Object.entries(pages)
              .filter(([key]) => !hub.children.includes(key))
              .map(([key, page]) => (
                <li key={key}>
                  <Link
                    href={page.path}
                    className="bg-sand text-ink-soft hover:text-ink inline-flex rounded-full px-4 py-2 text-sm font-semibold"
                  >
                    {page.title}
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      </main>
    </>
  );
}
