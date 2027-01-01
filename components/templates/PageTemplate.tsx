"use client";

import { siblingsOf, type PageWithKey } from "@/app/pages.config";
import {
  getBreadcrumbSchema,
  getBreadcrumbTrail,
  getFaqSchema,
  getLearningResourceSchema,
} from "@/lib/jsonld";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { PLAY_BTN } from "@/lib/ui-classes";
import { UnitHelp } from "@/components/organisms/UnitHelp";
import { useUsage } from "@/lib/track";
import { hasMusic } from "@/lib/audio";
import { SoundPanel } from "../molecules/SoundPanel";
import { UnitMusic, type Track } from "../molecules/UnitMusic";
import { SetupStage, type SetupStageProps } from "./SetupStage";
import { UnitFont } from "./UnitFont";
import { PageTitleBar } from "../molecules/PageTitleBar";

/** 全螢幕的目標元素；樣式在 styles/globals.css 的 #game-stage:fullscreen */
export const GAME_STAGE_ID = "game-stage";

export const PageTemplate = ({
  page,
  children,
  setup,
  track,
  holdMusic = false,
  linkOf = (path) => path,
}: {
  page: PageWithKey;
  children: React.ReactNode;
  /** 設定頁就是遊戲本身：場景鋪滿螢幕，左邊標題、右邊設定卡，按開始後卡片退場。說明與 FAQ 在設定卡的「說明」分頁，開始後在「?」 */
  setup: SetupStageProps;
  /** 現在放哪一首背景音樂；不給就是遊玩那首 */
  track?: Track;
  /** 先不放也不下載背景音樂：一進來就放音樂的單元，等畫面要用的圖到齊才放 */
  holdMusic?: boolean;
  /** 頂列的連結換成別的網址：自己引擎的實驗版要連到實驗版的姊妹頁 */
  linkOf?: (path: string) => string;
}) => {
  const key = String(page.key);
  useUsage(key, setup.started);
  const learningResourceSchema = getLearningResourceSchema(key);
  const breadcrumbSchema = getBreadcrumbSchema(key);
  const faqSchema = getFaqSchema(key);
  const trail = getBreadcrumbTrail(key).map((crumb) => ({ ...crumb, path: linkOf(crumb.path) }));
  const siblings = siblingsOf(key).map((one) => ({ ...one, path: linkOf(one.path) }));

  // 開始前說明在設定卡的分頁裡，頂列不再放一顆「?」
  const help = setup.started ? <UnitHelp pageKey={key} page={page} className={PLAY_BTN} /> : undefined;
  const toolbar = setup.started && !setup.play && hasMusic(key) ? (
    // 沒有設定的展示頁（認識新臺幣）：音樂還是要關得掉
    <TooltipProvider delayDuration={350} skipDelayDuration={600}>
      {help}
      <SoundPanel unit={key} row />
    </TooltipProvider>
  ) : help;

  return (
    <>
      <UnitFont />
      {hasMusic(key) && <UnitMusic unit={key} playing={setup.started && !holdMusic} track={track} />}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(learningResourceSchema),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbSchema),
        }}
      />
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}
      {!(setup.started && setup.play) && <PageTitleBar
        trail={trail}
        siblings={siblings}
        card={!(setup.plain && setup.started)}
        compact={setup.started}
        actions={toolbar}
      />}
      <SetupStage page={page} {...setup}>
        {children}
      </SetupStage>
    </>
  );
};
