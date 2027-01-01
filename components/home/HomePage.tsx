import { RenamedNotice } from "@/components/home/RenamedNotice";
import {
  FACT_BADGE,
  OfflineGuideDialog,
} from "@/components/atoms/OfflineGuideDialog";
import { HomeCatalog } from "@/components/home/HomeCatalog";
import { HomeStage } from "@/components/home/HomeStage";
import { getOrganizationSchema, getWebsiteSchema } from "@/lib/jsonld";
import { topics } from "@/lib/topics";
import { Link } from "next-view-transitions";
import Image from "next/image";
import { Fragment } from "react";

/** 首頁內容。lite：3D 用自己的引擎（正式頁）；不給是 three.js 版，只在開發時的 /three/home */
export function HomePage({ lite = false, scene }: { lite?: boolean; scene?: React.ReactNode }) {
  const websiteSchema = getWebsiteSchema();
  const organizationSchema = getOrganizationSchema();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteSchema),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(organizationSchema),
        }}
      />
      <HomeStage lite={lite} scene={scene}>
        <section id="games" className="home-catalog" aria-labelledby="find-tools">
          <div className="home-wrap">
            <HomeCatalog
              more={
                <p className="w-full">
                  不知道選哪個？看看
                  {Object.values(topics).map(({ path, name }, i) => (
                    <Fragment key={path}>
                      {i > 0 && "、"}
                      <Link href={path} className="whitespace-nowrap">{name}</Link>
                    </Fragment>
                  ))}
                </p>
              }
            />
          </div>
        </section>

        <footer className="home-foot">
          <div className="home-wrap">
            <div className="flex items-center gap-4">
              {/* 頁尾用趴姿：橫向剪影跟這條橫帶版型合，也讀得出「到底了」 */}
              <Image
                src="/images/mascot/barkley-lying.webp"
                alt=""
                aria-hidden
                width={160}
                height={160}
                className="size-20 shrink-0 object-contain"
              />
              <div className="max-w-xl text-base leading-[1.75] text-muted-foreground">
                <p>
                  認識新臺幣、看懂時鐘、算出找零。把生活裡真的用得到的能力，變成孩子玩得下去、能夠學習的小遊戲。
                </p>
              </div>
            </div>

            <ul className="flex flex-wrap gap-2.5">
              <li className={FACT_BADGE}>完全免費</li>
              {/* 這顆點得下去，會開安裝說明 */}
              <li>
                <OfflineGuideDialog />
              </li>
              <li className={FACT_BADGE}>
                <Link
                  href="/about"
                  className="underline decoration-2 underline-offset-4"
                >
                  關於我們
                </Link>
              </li>
              <li className={FACT_BADGE}>
                <Link
                  href="/privacy"
                  className="underline decoration-2 underline-offset-4"
                >
                  隱私權說明
                </Link>
              </li>
            </ul>
          </div>
        </footer>
        <RenamedNotice />
      </HomeStage>
    </>
  );
}
