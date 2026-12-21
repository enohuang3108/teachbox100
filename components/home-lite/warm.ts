// 預熱：滑到首頁（自己引擎）的連結就先開 worker、先畫好開場（lib/gl/shell.ts 的 warmOnIntent）
import { warmOnIntent } from "@/lib/gl/shell";
import { HOME_KEY, startHome } from "./boot";
import { WORKER_URL } from "./generated/boot";
import { HOME_FIELD, HOME_REST, HOME_REST_SIZE, HOME_SCENE, HOME_SCENE_SIZE } from "./generated/scene";

export const HOME_LITE_PATH = "/home-lite";

export const warmHomeOnIntent = () =>
  warmOnIntent(HOME_LITE_PATH, HOME_KEY, (canvas, search) =>
    startHome({ url: WORKER_URL }, { url: HOME_SCENE, size: HOME_SCENE_SIZE, rest: { url: HOME_REST, size: HOME_REST_SIZE }, field: HOME_FIELD }, canvas, search));
