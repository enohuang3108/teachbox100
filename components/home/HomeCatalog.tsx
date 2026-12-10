"use client";

import { homeGroups } from "@/app/home.config";
import { hubs, pages } from "@/app/pages.config";
import { FeedbackButton } from "@/components/atoms/FeedbackButton";
import { getUnitIllustrationSrc } from "@/lib/unit-illustration";
import * as Tabs from "@radix-ui/react-tabs";
import { Link } from "next-view-transitions";
import Image from "next/image";
import { type CSSProperties, useLayoutEffect, useState } from "react";

/** 終極密碼沒有去背插圖，直接畫玩法：在 28 和 61 之間猜一個數 */
const PasswordArt = () => (
  <span className="home-password" aria-hidden>
    <b>28</b>
    <strong>?</strong>
    <b>61</b>
  </span>
);

// 從單元回到首頁時，停在剛才選的分類。只記這個分頁，讀寫被瀏覽器擋掉就回到第一類
const GROUP_KEY = "home-group";
const readGroup = () => {
  try {
    return sessionStorage.getItem(GROUP_KEY);
  } catch {
    return null;
  }
};

/** 教具目錄。三組都在 HTML 裡（forceMount），沒選到的用 CSS 藏起來，爬蟲才讀得到全部單元 */
export function HomeCatalog() {
  const [group, setGroup] = useState<string>(homeGroups[0].key);
  // server 不知道選了哪一類，第一次 render 一律是第一類；在畫出來之前換過去，不會閃
  useLayoutEffect(() => {
    const saved = readGroup();
    if (homeGroups.some((g) => g.key === saved)) setGroup(saved!);
  }, []);
  const choose = (key: string) => {
    setGroup(key);
    try {
      sessionStorage.setItem(GROUP_KEY, key);
    } catch {
      /* 存不了就算了 */
    }
  };

  return (
    <Tabs.Root value={group} onValueChange={choose}>
      <Tabs.List className="home-tabs" aria-label="依用途分類">
        {homeGroups.map((group) => (
          <Tabs.Trigger key={group.key} value={group.key} className="home-tab">
            {group.title}
          </Tabs.Trigger>
        ))}
      </Tabs.List>

      {homeGroups.map((group) => (
        <Tabs.Content
          key={group.key}
          value={group.key}
          forceMount
          tabIndex={-1}
          className="home-panel"
        >
          <ul className="home-grid">
            {group.units.map(([key, tint]) => {
              const unit = pages[key];
              const src = getUnitIllustrationSrc(unit);
              return (
                <li key={key}>
                  <Link
                    href={unit.path}
                    className="home-card"
                    data-home="card"
                    data-tint={tint}
                    style={{ "--tint": tint } as CSSProperties}
                  >
                    <h3>{unit.title}</h3>
                    <p>{unit.slogan}</p>
                    <span className="home-art">
                      {key === "ultimate-password" ? (
                        <PasswordArt />
                      ) : (
                        <Image
                          src={src}
                          alt=""
                          width={560}
                          height={420}
                          sizes="(max-width: 1000px) 46vw, 24vw"
                          // 沒有去背圖的單元放整張封面，加圓角框起來
                          data-full={src.includes("/warm/") || undefined}
                        />
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {group.key === "practice" && (
            <p className="home-more">
              六個金錢單元照順序學：
              <Link href={hubs.coin.path}>{hubs.coin.title}</Link>
            </p>
          )}
        </Tabs.Content>
      ))}

      <p className="home-more">
        還缺哪一件教具？
        <FeedbackButton className="home-link" label="寫給我們" />
      </p>
    </Tabs.Root>
  );
}
