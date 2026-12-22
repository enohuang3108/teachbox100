import type { DrawVersion, ToolKey } from "@/components/draw/types";
import { DrawLiteScene, DrawLiteCanvas } from "./DrawLiteScene";
import { DRAW_BASE } from "./unit";

const linkOf = (path: string) => path.replace(/^\/draw(?=\/|$)/, DRAW_BASE);

/** 六頁共用的主體（components/draw/*Page.tsx）換成自己引擎的那一套 */
export const lite = (view: "island" | ToolKey): DrawVersion => ({ Scene: DrawLiteScene, before: <DrawLiteCanvas view={view} />, linkOf });
