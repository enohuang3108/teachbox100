"use client";

import { ScoreboardPage } from "@/components/scoreboard/ScoreboardPage";
import Engine from "@/components/scoreboard-lite/Engine";

export default function Page() {
  return <ScoreboardPage Engine={Engine} />;
}
