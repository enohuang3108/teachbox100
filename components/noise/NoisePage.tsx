"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { NoiseStage } from "@/components/noise/NoiseStage";
import { ThresholdSlider } from "@/components/noise/ThresholdSlider";
import { useMeadow } from "@/components/noise/useMeadow";
import type { MicState } from "@/components/noise/useNoiseMeter";
import type { Engine } from "@/components/practice/Spots";
import { Button } from "@/components/atoms/shadcn/button";
import { StepSetup } from "@/components/organisms/StepSetup";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { useNoiseStore } from "@/lib/noise/store";
import { AudioLines, Check, Mic } from "lucide-react";
import { useEffect, useState } from "react";

const pageInfo: PageWithKey = { ...pages.noise, key: "noise" };

const HINT: Partial<Record<MicState, string>> = {
  denied: "瀏覽器擋住了麥克風。點網址列左邊的鎖頭，把麥克風改成「允許」再試一次。",
  missing: "找不到麥克風，或是別的程式正在用。接好麥克風、關掉視訊會議，再試一次。",
  unsupported: "這個瀏覽器不支援麥克風，換 Chrome、Edge 或 Safari 開開看。",
  lost: "麥克風斷線了。接好之後再試一次。",
};

export function NoisePage({ Engine }: { Engine: Engine }) {
  const { limit, setLimit } = useNoiseStore();
  const { mic, playing, start, stop, started, zone, count, live } = useMeadow();
  const [settings, setSettings] = useState(false);
  // 敏感度記在這台裝置上，瀏覽器端才讀得到
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const hint = HINT[mic.state];
  const asking = mic.state === "starting";
  const panel = (
    <StepSetup
      tabs
      title="噪音計設定"
      steps={[
        {
          key: "limit",
          label: "音量",
          icon: AudioLines,
          summary: "",
          content: (
            <section className="space-y-5">
              {hint && (
                <p role="alert" className="bg-danger-soft text-danger-ink rounded-xl px-4 py-3 text-sm font-semibold">
                  {hint}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-h3 text-ink">麥克風</h3>
                {mic.state === "on" ? (
                  <output className="text-success-ink flex h-10 items-center gap-1.5 text-sm font-semibold">
                    <Check className="size-4" aria-hidden />
                    可以使用了
                  </output>
                ) : (
                  <Button variant="outline" className="rounded-full active:scale-[0.97]" disabled={asking} onClick={() => void mic.start()}>
                    <Mic className="size-4" aria-hidden />
                    {asking && !playing ? "等待授權…" : "允許使用麥克風"}
                  </Button>
                )}
              </div>
              <header>
                <h3 className="text-h3 text-ink">多大聲算太吵？</h3>
                <p className="text-muted-foreground mt-1 text-sm">
                  敏感度越高，一點聲音就算太吵。草地前面的紅旗就是上限，開始之後也能調。
                </p>
              </header>
              {/* 目前是哪一段浮在滑桿上面 */}
              <div className="pt-12">
                <ThresholdSlider live={live} value={limit} onChange={setLimit} />
              </div>
              <div>
                <h3 className="text-h3 text-ink">安靜就有動物來</h3>
                <p className="text-muted-foreground mt-1 text-sm">
                  安靜一陣子，動物會一隻一隻走出來。太吵牠們會先抬頭，還是吵就全部跑掉。
                </p>
              </div>
              <p className="text-muted-foreground border-border border-t pt-4 text-sm">
                聲音只在這台裝置上計算，不會被錄下來，也不會送到任何伺服器。
              </p>
            </section>
          ),
        },
      ]}
      note={started ? "調了馬上生效" : mic.state === "on" ? "" : "會先問能不能用麥克風"}
      // 等授權時不能再按一次；沒有要老師修的東西，所以不亮紅字
      blocker={asking ? "" : null}
      startLabel={started ? "繼續" : asking && playing ? "等待授權…" : "開始"}
      onStart={() => {
        setSettings(false);
        if (!started) start();
      }}
    />
  );

  return (
    <PageTemplate
      page={pageInfo}
      setup={{
        open: hydrated && (!started || settings),
        started,
        onClose: () => setSettings(false),
        panel,
        play: {
          onSettings: () => setSettings(true),
          audio: null,
          leave: { title: "要關掉噪音計嗎？", description: "麥克風會停，草地上的動物也會回家。", cancel: "繼續聽" },
          onExit: () => {
            setSettings(false);
            stop();
          },
          phoneRow: true,
        },
      }}
    >
      <NoiseStage Engine={Engine} started={started} zone={zone} count={count} live={live} limit={limit} onLimit={setLimit} />
    </PageTemplate>
  );
}
