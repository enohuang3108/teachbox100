import { pages, type Page } from "@/app/pages.config";
import { CURRICULUM, pageSeo } from "@/lib/seo-content";
import { RELATED } from "@/lib/related-units";
import { getUnitIllustrationSrc } from "@/lib/unit-illustration";
import { cn } from "@/lib/utils";
import { HoverPrefetchLink } from "@/components/atoms/HoverPrefetchLink";
import Image from "next/image";

/**
 * 單元的說明、課綱對應、FAQ 與相關教具。
 * 遊戲本體是 client component，爬蟲拿到的 HTML 只有這段文字，
 * 所以必須留在 server 端渲染，不能包成互動元件。
 * 開始前放在設定卡的「說明」分頁（SetupStage、StepSetup），開始後與分類頁放在「?」（UnitHelp）。
 */
export function UnitSeoSection({
  pageKey,
  page,
  className,
  illustration = true,
}: {
  pageKey: string;
  page: Page;
  className?: string;
  /** 設定卡裡旁邊就是 3D 場景，不用再放一張插圖 */
  illustration?: boolean;
}) {
  const seo = pageSeo[pageKey];
  if (!seo) return null;

  return (
    <section className={cn("border-ink/10 mx-auto mt-20 w-full max-w-4xl border-t pt-12", className)}>
      {/* 用去背版封面直接站在紙上，不加底板也不加框 —— 有框就變成
          「又一張卡片」，插畫本身的剪影才是這裡想要的重點。
          多數單元用 warm 封面對應的 cutout 圖；已有透明 PNG 的單元直接指定它。 */}
      <div className="flex flex-col-reverse gap-6 md:flex-row md:items-start md:gap-8">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-ink text-2xl font-extrabold">
            關於「{page.title}」
          </h2>
          <p className="text-muted-foreground mt-4 text-base leading-[1.9]">
            {page.intro}
          </p>
          {/* 練習重點只對有課綱對應的教材單元有意義；計時器、計分板這類
            課堂工具沒有「要練什麼」，列出來只是灌水 */}
          {seo.curriculum && (
            <dl className="text-muted-foreground mt-4 flex flex-col gap-1.5 text-sm leading-[1.8]">
              <div className="flex gap-2">
                <dt className="text-ink-soft shrink-0 font-semibold">
                  練習重點
                </dt>
                <dd>{seo.teaches}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="text-ink-soft shrink-0 font-semibold">
                  108 課綱
                </dt>
                <dd>
                  <ul className="flex flex-col gap-1">
                    {seo.curriculum.map((code) => (
                      <li key={code}>
                        <span className="text-ink font-semibold">{code}</span>{" "}
                        {CURRICULUM[code]}
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            </dl>
          )}
        </div>
        {illustration && <div className="relative aspect-[4/3] w-full shrink-0 md:w-64">
          <Image
            fill
            src={getUnitIllustrationSrc(page)}
            sizes="(max-width: 768px) 92vw, 256px"
            alt=""
            className="object-contain"
          />
        </div>}
      </div>

      {/* 分類頁才有：各單元的先後，只有這裡說得出來 */}
      {seo.steps && (
        <>
          <h2 className="font-display text-ink mt-12 text-2xl font-extrabold">建議的學習順序</h2>
          <ol className="mt-4 flex flex-col gap-3">
            {seo.steps.map(({ pageKey: key, note }, i) => (
              <li key={key} className="flex gap-3">
                <span aria-hidden className="bg-sand text-ink-soft mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold">
                  {i + 1}
                </span>
                <div className="text-muted-foreground text-base leading-[1.9]">
                  <HoverPrefetchLink href={pages[key].path} className="text-ink font-semibold underline-offset-4 hover:underline">
                    {pages[key].title}
                  </HoverPrefetchLink>
                  <p>{note}</p>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}

      <h2 className="font-display text-ink mt-12 text-2xl font-extrabold">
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

      <h2 className="font-display text-ink mt-12 text-2xl font-extrabold">
        相關教具
      </h2>
      <ul className="mt-4 flex flex-col gap-2">
        {RELATED[pageKey as keyof typeof RELATED].map((key) => (
          <li key={key}>
            {/* 一進頁就全部預抓，白板的頻寬與記憶體吃不消；滑過去才抓 */}
            <HoverPrefetchLink
              href={pages[key].path}
              className="bg-paper-warm border-ink/10 hover:bg-sand duration-hover flex items-center gap-3 rounded-2xl border px-3 py-2 transition-colors ease-out"
            >
              <Image src={getUnitIllustrationSrc(pages[key])} alt="" width={56} height={42} sizes="56px" className="h-auto w-14 shrink-0" />
              <span className="min-w-0">
                <span className="text-ink block font-semibold">{pages[key].title}</span>
                <span className="text-muted-foreground block text-sm">{pages[key].slogan}</span>
              </span>
            </HoverPrefetchLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
