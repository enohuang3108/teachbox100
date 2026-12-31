"use client";

import { pages, type PageWithKey } from "@/app/pages.config";
import type { Engine } from "@/components/practice/Spots";
import { PageTemplate } from "@/components/templates/PageTemplate";
import { loadSounds } from "@/lib/hooks/useSound";
import { clearOrder } from "@/lib/scoreboard/buzz";
import { MAX_TEAMS } from "@/lib/scoreboard/rules";
import { activeTeams, useScoreboardStore, type Mode } from "@/lib/scoreboard/store";
import { useSharedSetup } from "@/lib/share/useSharedSetup";
import { useEffect, useState } from "react";
import { FieldStage } from "./FieldStage";
import { Scoreboard } from "./Scoreboard";
import { SetupPanel } from "./SetupPanel";

const pageInfo: PageWithKey = { ...pages.scoreboard, key: "scoreboard" };

const teamsOf = (mode: Mode) => activeTeams({ ...useScoreboardStore.getState(), mode });
const sameTeams = (mode: Mode, names: string[]) => JSON.stringify(teamsOf(mode).map((t) => t.name)) === JSON.stringify(names.slice(0, MAX_TEAMS));

export function ScoreboardPage({ Engine }: { Engine: Engine }) {
  const { mode, resetScores, sound, setSound } = useScoreboardStore();
  // 組名與分數記在這台裝置上，瀏覽器端才讀得到
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [started, setStarted] = useState(false);
  const [settings, setSettings] = useState(false);
  /** 打開別人的連結就重掛設定卡，框裡的名單才會換成新的 */
  const [loaded, setLoaded] = useState(0);
  useSharedSetup("scoreboard", ({ mode, names, step }, _bankId, own) => {
    // 自己存的同一班：接著計，分數與復原都留著
    if (own && sameTeams(mode, names)) {
      useScoreboardStore.getState().setMode(mode);
      useScoreboardStore.setState({ step });
      return setLoaded((n) => n + 1);
    }
    // 分數從 0 開始：拿到連結的是另一個班
    const teams = names.slice(0, MAX_TEAMS).map((name, id) => ({ id, name, score: 0 }));
    useScoreboardStore.setState({
      mode,
      ...(mode === "duel" ? { duel: teams } : { teams }),
      step,
      history: [],
    });
    setLoaded((n) => n + 1);
    setSettings(true);
  }, {
    losing: ({ mode, names }) => (!sameTeams(mode, names) && teamsOf(mode).some((t) => t.score !== 0) ? "現在的分數" : null),
  });

  return (
    <PageTemplate
      page={pageInfo}
      setup={{
        open: hydrated && (!started || settings),
        started,
        onClose: () => setSettings(false),
        panel: (
          <SetupPanel
            key={loaded}
            startLabel={started ? "繼續計分" : "開始計分"}
            onStart={() => {
              if (sound) loadSounds("scoreboard-plus", "scoreboard-minus");
              setSettings(false);
              setStarted(true);
            }}
          />
        ),
        play: {
          onSettings: () => setSettings(true),
          sound,
          onSound: setSound,
          leave: { title: "要離開計分板嗎？", description: "組名和分數都會留著，下次按開始就接著計。", cancel: "繼續計分" },
          onExit: () => {
            setSettings(false);
            setStarted(false);
          },
          restart: { description: "每一組的分數都會歸零，組名留著。", cancel: "繼續計分" },
          onRestart: () => {
            resetScores();
            clearOrder();
          },
          phoneRow: true,
        },
      }}
    >
      {started && mode === "groups" ? <Scoreboard /> : <FieldStage Engine={Engine} started={started} />}
    </PageTemplate>
  );
}
