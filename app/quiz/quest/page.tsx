"use client";

import { QuestGame } from "@/components/quest/QuestGame";
import { QuestLite, QuestLiteCanvas } from "@/components/quest-lite/QuestLite";

export default function Page() {
  return <QuestGame Scene={QuestLite} canvas={(started) => <QuestLiteCanvas started={started} />} />;
}
