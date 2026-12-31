"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import { MultiplicationStage } from "@/components/multiplication/MultiplicationStage";
import { SetupPanel } from "@/components/multiplication/SetupPanel";
import { useQuiz } from "@/components/multiplication/useQuiz";
import type { Engine } from "@/components/practice/Spots";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { useMultiplicationStore } from "@/lib/math/store";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { useEffect, useState } from "react";

const pageInfo: PageWithKey = { ...pages.multiplication, key: "multiplication" };

export function MultiplicationPage({ Engine }: { Engine: Engine }) {
  // persist 要等 client 才有資料，先擋住設定卡；舞台照預設值先畫，3D 才不用等 React
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const [started, setStarted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(true);
  useSharedSetup("multiplication", (setup) => {
    useMultiplicationStore.setState({ tables: [...setup.tables].sort((a, b) => a - b), count: setup.count });
    setSetupOpen(true);
  });
  const { tables, count, sound, showArray, setSound } = useMultiplicationStore();
  const quiz = useQuiz(sound);
  const { round, finished } = quiz;
  // 設定卡改的是 store；round 是這一輪開始時的範圍與題數
  const changed = count !== round.count || tables.join() !== round.tables.join();

  const begin = () => {
    quiz.start({ tables, count });
    setSetupOpen(false);
    setStarted(true);
  };
  /** 回到剛才那一輪；設定改回這一輪用的 */
  const resume = () => {
    useMultiplicationStore.setState(round);
    setSetupOpen(false);
  };
  const exit = () => {
    quiz.stop();
    setStarted(false);
    setSetupOpen(true);
  };

  const panel = !started || finished ? (
    <SetupPanel
      playing={started}
      startLabel="開始練習"
      onStart={begin}
      cancel={started ? { label: "回到結果", onClick: resume } : undefined}
    />
  ) : changed ? (
    <SetupPanel
      playing
      startLabel="重新開始"
      onStart={begin}
      cancel={{ label: "不改了，繼續", onClick: resume }}
      note="改了範圍或題數，要重新開始"
    />
  ) : (
    <SetupPanel playing startLabel="繼續練習" onStart={resume} />
  );

  return (
    <PageTemplate
      page={pageInfo}
      setup={{
        open: hydrated && setupOpen,
        started,
        panel,
        onClose: resume,
        play: {
          onSettings: () => setSetupOpen(true),
          sound,
          onSound: setSound,
          onRestart: () => quiz.start(round),
          onExit: exit,
          leave: {
            title: "要離開這一輪嗎？",
            description: "這一輪的作答不會保留，會回到設定頁。",
            cancel: "繼續練習",
          },
          status: finished ? undefined : (
            <p className="bg-card border-border text-ink text-body flex min-h-10 items-center rounded-full border px-4 font-bold whitespace-nowrap tabular-nums shadow-xs md:min-h-11">
              第 {quiz.number} / {round.count} 題・答對 {quiz.correct}
            </p>
          ),
          phoneRow: true,
        },
      }}
    >
      <MultiplicationStage
        Engine={Engine}
        quiz={quiz}
        started={started}
        sound={sound}
        tables={tables}
        showArray={showArray}
        onSettings={() => setSetupOpen(true)}
      />
    </PageTemplate>
  );
}
