import { pages } from "@/app/pages.config";
import { HoverPrefetchLink } from "@/components/atoms/HoverPrefetchLink";
import { STAGE_COLORS } from "@/components/home/stage";
import { UnitFont } from "@/components/templates/UnitFont";
import { getTopicSchemas } from "@/lib/jsonld";
import { plainMetadata } from "@/lib/seo";
import { topics } from "@/lib/topics";
import { getUnitIllustrationSrc } from "@/lib/unit-illustration";
import { ArrowRight } from "lucide-react";
import Image from "next/image";

type Props = { params: Promise<{ topic: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(topics).map((topic) => ({ topic }));

export async function generateMetadata({ params }: Props) {
  const { title, description, path } = topics[(await params).topic];
  return plainMetadata({ title, description, path });
}

export default async function TopicPage({ params }: Props) {
  const key = (await params).topic;
  const topic = topics[key];
  return (
    <main className="text-ink min-h-svh" style={{ backgroundColor: STAGE_COLORS[0] }}>
      <UnitFont />
      {getTopicSchemas(key).map((schema, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ))}
      <article className="mx-auto w-full max-w-4xl px-4 pt-6 pb-20 md:px-8 md:pt-28">
        <h1 className="text-hero">{topic.heading}</h1>
        <p className="text-body-lg text-ink-soft mt-4 max-w-3xl">{topic.intro}</p>

        <h2 className="text-h2 mt-10">你的情況</h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {topic.picks.map(({ when, use }) => (
            <li key={when}>
              <HoverPrefetchLink
                href={pages[use].path}
                className="bg-card border-border hover:bg-sand duration-hover flex h-full items-center gap-4 rounded-2xl border p-3 pr-4 transition-[background-color,transform] ease-out active:scale-[0.97]"
              >
                <Image src={getUnitIllustrationSrc(pages[use])} alt="" width={80} height={60} sizes="80px" className="h-auto w-20 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="text-body text-ink-soft block">{when}</span>
                  <span className="text-h3 block">{pages[use].title}</span>
                </span>
                <ArrowRight className="text-ink-soft size-5 shrink-0" aria-hidden />
              </HoverPrefetchLink>
            </li>
          ))}
        </ul>

        <h2 className="text-h2 mt-14">差在哪裡</h2>
        <ul className="divide-border mt-2 divide-y">
          {topic.tools.map(({ key: unit, fit, facts }) => (
            <li key={unit} className="grid gap-x-8 gap-y-3 py-6 md:grid-cols-[minmax(0,1fr)_16rem]">
              <div>
                <h3 className="text-h3">
                  <HoverPrefetchLink href={pages[unit].path} className="underline decoration-2 underline-offset-4">
                    {pages[unit].title}
                  </HoverPrefetchLink>
                </h3>
                <p className="text-body-lg text-ink-soft mt-2">{fit}</p>
              </div>
              <dl className="text-body flex flex-col gap-1">
                {facts.map(([name, value]) => (
                  <div key={name} className="flex gap-3">
                    <dt className="text-ink-soft shrink-0">{name}</dt>
                    <dd className="font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>

        <h2 className="text-h2 mt-10">常見問題</h2>
        <dl className="mt-4 flex max-w-3xl flex-col gap-6">
          {topic.faq.map(({ q, a }) => (
            <div key={q}>
              <dt className="text-h3">{q}</dt>
              <dd className="text-body-lg text-ink-soft mt-1">{a}</dd>
            </div>
          ))}
        </dl>
      </article>
    </main>
  );
}
