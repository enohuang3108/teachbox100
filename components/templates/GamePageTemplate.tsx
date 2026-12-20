import { pages, type PageKey, type PageWithKey } from "@/app/pages.config";
import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { CircleHelpIcon } from "../atoms/ani-icons/CircleHelpIcon";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../atoms/shadcn/dialog";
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

export const GamePageTemplate = ({
  page,
  children,
  settings,
  resetGame,
  tips,
  steps,
  share,
  setupOpen: controlledOpen,
  onSetupOpenChange,
}: {
  page: PageKey;
  children: React.ReactNode;
  settings: React.ReactNode[];
  /** 設定要分好幾站時給這個，取代預設只有一站的「出題」 */
  steps?: SetupStep[];
  /** 給了就在設定最後一步放「分享設定」 */
  share?: ShareConfig;
  /** 頁面要自己打開設定時（例如載入分享連結）才接管 */
  setupOpen?: boolean;
  onSetupOpenChange?: (open: boolean) => void;
  resetGame: () => void;
  tips?: React.ReactNode;
}) => {
  const pageInfo: PageWithKey = { ...pages[page], key: page };

  // 介紹頁 →（開始練習）設定 →（開始練習）出題；頂列的設定鈕再打開同一個對話框
  const [entered, setEntered] = useState(false);
  const [innerOpen, setInnerOpen] = useState(false);
  const setupOpen = controlledOpen ?? innerOpen;
  const setSetupOpen = onSetupOpenChange ?? setInnerOpen;

  const hint = tips && (
    <Dialog>
      <Tip label="提示" side="left">
        <DialogTrigger aria-label="提示" className={PLAY_BTN}>
          <CircleHelpIcon className="p-0" size={20} />
        </DialogTrigger>
      </Tip>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>提示</DialogTitle>
          {tips}
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );

  return (
    <>
      <PageTemplate
        page={pageInfo}
        actions={{
          onSettings: () => setSetupOpen(true),
          reset: { label: "重新出題", onClick: resetGame },
          hint,
        }}
        landing={{
          startLabel: "開始練習",
          onStart: () => setSetupOpen(true),
          entered,
        }}
      >
        {children}
      </PageTemplate>

      {/* 放在 PageTemplate 外面：介紹頁階段 children 不渲染，設定要在那時就能開 */}
      <Dialog open={setupOpen} onOpenChange={setSetupOpen}>
        <DialogContent className="max-w-4xl gap-0 overflow-hidden p-0 sm:rounded-[1.5rem]">
          <StepSetup
            title={`${pageInfo.title}設定`}
            startLabel="開始練習"
            share={share}
            // 用這個樣板的金錢與時鐘練習都有題目可標注音
            offerZhuyin
            onStart={() => {
              resetGame();
              setSetupOpen(false);
              setEntered(true);
            }}
            steps={steps ?? [
              {
                key: "rules",
                label: "出題",
                icon: SlidersHorizontal,
                summary: "練習中也能再改",
                content: (
                  <section className="space-y-5">
                    <header>
                      <h3 className="text-h3 text-ink">怎麼出題？</h3>
                      <DialogDescription className="mt-1">
                        練習中按右上角的設定也能再改。
                      </DialogDescription>
                    </header>
                    <div className="flex flex-col gap-6">{settings}</div>
                  </section>
                ),
              },
            ]}
          />
        </DialogContent>
      </Dialog>
    </>
  );
};
