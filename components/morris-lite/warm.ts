// 預熱：滑到圈叉搶答（自己引擎）的連結就先開 worker、先畫好第一格（lib/gl/shell.ts 的 warmOnIntent）
import { warmOnIntent as warm } from "@/lib/gl/shell";
import { MORRIS_KEY, startEngine } from "./boot";
import { WORKER_URL } from "./generated/boot";
import { SCENE, SCENE_SIZE } from "./generated/scene";

export const MORRIS_LITE_PATH = "/quiz/morris-lite";

export const warmMorrisOnIntent = () => warm(MORRIS_LITE_PATH, MORRIS_KEY, (canvas, search) => startEngine({ url: WORKER_URL }, { url: SCENE, size: SCENE_SIZE }, canvas, search), "size-full");
