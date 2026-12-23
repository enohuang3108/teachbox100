"use client";

import { siblingsOf, type PageWithKey } from "@/app/pages.config";
import {
  getBreadcrumbSchema,
  getBreadcrumbTrail,
  getFaqSchema,
  getLearningResourceSchema,
} from "@/lib/jsonld";
import { FullscreenButton } from "@/components/atoms/FullscreenButton";
import { SettingsButton } from "@/components/atoms/SettingsButton";
import { SoundToggleButton } from "@/components/atoms/SoundToggleButton";
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { PLAY_BTN } from "@/lib/ui-classes";
import { Tip } from "./GamePageTemplate";
import { UnitHero } from "@/components/organisms/UnitHero";
import { UnitSeoSection } from "@/components/organisms/UnitSeoSection";
import { UnitHelp } from "@/components/organisms/UnitHelp";
import { useState } from "react";
import { SetupStage, type SetupStageProps } from "./SetupStage";
import { UnitFont } from "./UnitFont";
import { PageTitleBar } from "../molecules/PageTitleBar";

/** 全螢幕的目標元素；樣式在 styles/globals.css 的 #game-stage:fullscreen */
export const GAME_STAGE_ID = "game-stage";

interface UnitActions {
  onSettings?: () => void;
  sound?: { on: boolean; onToggle: (on: boolean) => void };
  reset?: { label: string; onClick: () => void };
  hint?: React.ReactNode;
}

export const PageTemplate = ({
  page,
  children,
  actions,
  landing,
  setup,
  linkOf = (path) => path,
}: {
  page: PageWithKey;
  children: React.ReactNode;
  actions?: UnitActions;
  /** 給了就先只顯示介紹頁（說明＋FAQ），按開始鈕才換成內容；內容頁不再掛 SEO 區塊 */
  landing?: {
    startLabel: string;
    onStart?: () => void;
    /** 要先開設定再進內容時由頁面控制；不給就是按下開始鈕立刻進 */
    entered?: boolean;
  };
  /** 設定頁就是遊戲本身：場景鋪滿螢幕，左邊標題、右邊設定卡，按開始後卡片退場。說明與 FAQ 收進頂列的「?」 */
  setup?: SetupStageProps;
  /** 頂列的連結換成別的網址：自己引擎的實驗版要連到實驗版的姊妹頁 */
  linkOf?: (path: string) => string;
}) => {
  const [enteredState, setEntered] = useState(!landing);
  const entered = landing?.entered ?? enteredState;
  const key = String(page.key);
  const learningResourceSchema = getLearningResourceSchema(key);
  const breadcrumbSchema = getBreadcrumbSchema(key);
  const faqSchema = getFaqSchema(key);
  const trail = getBreadcrumbTrail(key).map((crumb) => ({ ...crumb, path: linkOf(crumb.path) }));
  const siblings = siblingsOf(key).map((one) => ({ ...one, path: linkOf(one.path) }));
  const showTools = Boolean(actions && (setup ? setup.started : entered));

  const help = <UnitHelp pageKey={key} page={page} className={PLAY_BTN} />;
  const toolbar = showTools && actions ? (
    <TooltipProvider delayDuration={350} skipDelayDuration={600}>
      <div className="contents" inert={setup?.open}>
        <Tip label="全螢幕" side="left">
          <FullscreenButton targetId={GAME_STAGE_ID} className={PLAY_BTN} />
        </Tip>
      </div>
      {help}
      <div className="contents" inert={setup?.open}>
        {actions.hint}
        {actions.sound && <SoundToggleButton {...actions.sound} className={PLAY_BTN} tipSide="left" />}
        {actions.onSettings && <SettingsButton onClick={actions.onSettings} className={PLAY_BTN} tipSide="left" />}
        {actions.reset && (
          <Tip label={actions.reset.label} side="left">
            <RefreshCWIcon className={PLAY_BTN} size={20} aria-label={actions.reset.label} onClick={actions.reset.onClick} />
          </Tip>
        )}
      </div>
    </TooltipProvider>
  ) : setup ? help : undefined;

  return (
    <>
      <UnitFont />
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
      {!(setup?.started && setup.play) && <PageTitleBar
        trail={trail}
        siblings={siblings}
        card={!!setup && !(setup.plain && setup.started)}
        compact={showTools || setup?.started}
        floatingActions={showTools}
        actions={toolbar}
      />}
      {setup && (
        <SetupStage page={page} {...setup}>
          {children}
        </SetupStage>
      )}
      {!entered && landing && (
        <div className="px-4 pb-20 md:px-8">
          <UnitHero
            page={page}
            intro={page.intro}
            startLabel={landing.startLabel}
            onStart={() => {
              setEntered(true);
              window.scrollTo({ top: 0 });
              landing.onStart?.();
            }}
          />
          <UnitSeoSection pageKey={key} page={page} withIntro={false} />
        </div>
      )}
      {/* 扣掉 PageTitleBar 的 h-16，短頁面才不會多出一截捲動 */}
      {entered && !setup && (
        <main
          className="flex min-h-[calc(100svh-4rem)] flex-col items-center p-4 md:p-8"
          style={{ justifyContent: "safe center" }}
        >
          {/* 全螢幕只吃這一塊：頂列與下面的 SEO／FAQ 不在子樹裡，自然不會出現 */}
          <div
            id={GAME_STAGE_ID}
            data-unit={key}
            className="mx-auto w-full max-w-4xl"
          >
            {/* 全螢幕時整塊等比縮小到塞得下，縮放比例由 FullscreenButton 寫進 --fs-scale */}
            <div data-stage-inner>
              {page.guide && (
                <p className="text-muted-foreground mt-2 mb-6 text-lg">
                  {page.guide}
                </p>
              )}
              <div className="w-full">{children}</div>
            </div>
          </div>

          {!landing && <UnitSeoSection pageKey={key} page={page} />}
        </main>
      )}
    </>
  );
};
