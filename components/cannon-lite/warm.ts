// 預熱：滑到城堡戰（自己引擎）的連結就先開 worker、先畫好第一格（lib/gl/shell.ts 的 warmOnIntent）
import { warmOnIntent as warm } from "@/lib/gl/shell";
import { LITE_KEY, startEngine } from "./boot";
import { WORKER_URL } from "./generated/boot";
import { CANNON_SCENE } from "./generated/scene";

export const LITE_PATH = "/quiz/cannon-lite";

export const warmOnIntent = () => warm(LITE_PATH, LITE_KEY, (canvas, search) => startEngine({ url: WORKER_URL }, CANNON_SCENE, canvas, search), "size-full");
