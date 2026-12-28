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
import { RefreshCWIcon } from "@/components/atoms/ani-icons/refresh-cw";
import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { PLAY_BTN } from "@/lib/ui-classes";
import { Tip } from "./GamePageTemplate";
import { UnitHelp } from "@/components/organisms/UnitHelp";
import { hasMusic } from "@/lib/audio";
import { SoundPanel } from "../molecules/SoundPanel";
import { UnitMusic, type Track } from "../molecules/UnitMusic";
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
  setup,
  track,
  holdMusic = false,
  linkOf = (path) => path,
}: {
  page: PageWithKey;
  children: React.ReactNode;
  actions?: UnitActions;
  /** 設定頁就是遊戲本身：場景鋪滿螢幕，左邊標題、右邊設定卡，按開始後卡片退場。說明與 FAQ 收進頂列的「?」 */
  setup: SetupStageProps;
  /** 現在放哪一首背景音樂；不給就是遊玩那首 */
  track?: Track;
  /** 先不放也不下載背景音樂：一進來就放音樂的單元，等畫面要用的圖到齊才放 */
  holdMusic?: boolean;
  /** 頂列的連結換成別的網址：自己引擎的實驗版要連到實驗版的姊妹頁 */
  linkOf?: (path: string) => string;
}) => {
  const key = String(page.key);
  const learningResourceSchema = getLearningResourceSchema(key);
  const breadcrumbSchema = getBreadcrumbSchema(key);
  const faqSchema = getFaqSchema(key);
  const trail = getBreadcrumbTrail(key).map((crumb) => ({ ...crumb, path: linkOf(crumb.path) }));
  const siblings = siblingsOf(key).map((one) => ({ ...one, path: linkOf(one.path) }));
  const showTools = Boolean(actions && setup.started);

  const help = <UnitHelp pageKey={key} page={page} className={PLAY_BTN} />;
  const toolbar = showTools && actions ? (
    <TooltipProvider delayDuration={350} skipDelayDuration={600}>
      <div className="contents" inert={setup.open}>
        <Tip label="全螢幕" side="left">
          <FullscreenButton targetId={GAME_STAGE_ID} className={PLAY_BTN} />
        </Tip>
      </div>
      {help}
      <div className="contents" inert={setup.open}>
        {actions.hint}
        {actions.sound && <SoundPanel unit={key} sound={actions.sound.on} onSound={actions.sound.onToggle} />}
        {actions.onSettings && <SettingsButton onClick={actions.onSettings} className={PLAY_BTN} tipSide="left" />}
        {actions.reset && (
          <Tip label={actions.reset.label} side="left">
            <RefreshCWIcon className={PLAY_BTN} size={20} aria-label={actions.reset.label} onClick={actions.reset.onClick} />
          </Tip>
        )}
      </div>
    </TooltipProvider>
  ) : setup.started && !setup.play && hasMusic(key) ? (
    // 沒有設定也沒有工具的展示頁（認識新臺幣）：音樂還是要關得掉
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
        floatingActions={showTools}
        actions={toolbar}
      />}
      <SetupStage page={page} {...setup}>
        {children}
      </SetupStage>
    </>
  );
};
