"use client";

import type { PageWithKey } from "@/app/pages.config";
import { createContext } from "react";

/** SetupStage 給設定卡（StepSetup）的單元資料：有值就多一個「說明」分頁。遊戲中打開的設定不給，那時有「?」 */
export const SetupHelpContext = createContext<PageWithKey | null>(null);
