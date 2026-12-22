import { pages, type PageKey } from "@/app/pages.config";
import type { Practice } from "@/components/practice/usePractice";
import { useEffect, useRef, useState } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "../atoms/shadcn/tooltip";
import { StepSetup, type SetupStep } from "../organisms/StepSetup";
import type { ShareConfig } from "../organisms/ShareDialog";
import { PLAY_BTN } from "@/lib/ui-classes";
import { PageTemplate } from "./PageTemplate";

/**
 * 頂列圓鈕的說明泡泡。
 * 包一層 span 當觸發器：這幾顆鈕（動畫 icon、FullscreenButton）沒有把 ref 轉出 DOM 節點，
 * asChild 直接掛在它們身上會定位不到。四顆都已經有 aria-label，讀螢幕器不靠 tooltip。
 */
export const Tip = ({
  label,
  side,
  children,
}: {
  label: string;
  /** 泡泡往哪邊開；直排的鈕要往旁邊，才不會蓋到上下那顆 */
  side?: "left" | "right";
  children: React.ReactNode;
}) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <span className="inline-flex">{children}</span>
    </TooltipTrigger>
    <TooltipContent side={side}>{label}</TooltipContent>
  </Tooltip>
);

export const ACTION_BTN = PLAY_BTN;

const LEAVE = {
  title: "要離開練習嗎？",
  description: "會回到設定頁，調過的設定都留著。",
  cancel: "繼續練習",
};

/**
 * 一題一題練的教材（金錢五頁、時鐘）：設定頁就是單元頁，按開始後圓鈕浮在場景上。
 * 沒有一局也不計時，所以沒有「重新」與「暫停」；換一題在題目框上緣（PracticeCard）。
 * children 是 PracticeStage，設定頁時就看得到，題目會跟著設定換。
 */
export const GamePageTemplate = ({
  page,
  practice,
  steps,
  questionKey,
  onNewQuestion,
  share,
  children,
}: {
  page: PageKey;
  practice: Practice;
  /** 設定卡的分頁 */
  steps: SetupStep[];
  /** 會影響出題的設定串成的字串；變了才換題，只改外觀或回答方式就留在同一題 */
  questionKey: string;
  /** preview：設定頁拿來當場景的那一題，可以挑一題好看的 */
  onNewQuestion: (preview: boolean) => void;
  /** 給了就在設定最後一步放「分享設定」 */
  share?: ShareConfig;
  children: React.ReactNode;
}) => {
  const { hydrated, started, setStarted, setupOpen, setSetupOpen, sound, setSound, clearFeedback } = practice;
  const info = { ...pages[page], key: page };
  const [asked, setAsked] = useState(questionKey);
  const changed = started && asked !== questionKey;

  const renew = (preview = false) => {
    clearFeedback();
    onNewQuestion(preview);
    setAsked(questionKey);
  };

  // 設定頁的場景跟著設定走；拖滑桿時等停手才換，畫面不會一直跳
  const first = useRef(true);
  useEffect(() => {
    if (!hydrated || started) return;
    const wait = first.current ? 0 : 250;
    first.current = false;
    const id = window.setTimeout(() => renew(true), wait);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, started, questionKey]);

  /** 關掉設定卡回到練習；改了出題就換一題，其他設定直接生效 */
  const resume = () => {
    if (changed) renew();
    setSetupOpen(false);
  };
  const begin = () => {
    renew();
    setSetupOpen(false);
    setStarted(true);
  };

  return (
    <PageTemplate
      page={info}
      setup={{
        open: hydrated && setupOpen,
        started,
        onClose: resume,
        panel: (
          <StepSetup
            tabs
            title={`${info.title}設定`}
            steps={steps}
            // 用這個樣板的都有題目可標注音
            offerZhuyin
            zhuyinPosition="after"
            share={started ? undefined : share}
            startLabel={started ? "繼續練習" : "開始練習"}
            onStart={started ? resume : begin}
            note={changed ? "改了出題，會換一題" : undefined}
          />
        ),
        play: {
          onSettings: () => setSetupOpen(true),
          sound,
          onSound: setSound,
          leave: LEAVE,
          onExit: () => {
            clearFeedback();
            setStarted(false);
            setSetupOpen(true);
          },
          phoneRow: true,
        },
      }}
    >
      {hydrated && children}
    </PageTemplate>
  );
};
