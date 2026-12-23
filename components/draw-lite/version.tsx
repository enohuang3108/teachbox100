import type { DrawVersion, ToolKey } from "@/components/draw/types";
import { DrawLiteScene, DrawLiteCanvas } from "./DrawLiteScene";

/** 六頁共用的主體（components/draw/*Page.tsx）用自己的引擎畫 */
export const lite = (view: "island" | ToolKey): DrawVersion => ({ Scene: DrawLiteScene, before: <DrawLiteCanvas view={view} /> });
