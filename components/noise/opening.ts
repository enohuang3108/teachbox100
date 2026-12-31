import { DEFAULT_LIMIT } from "@/lib/noise/meter";

/** 噪音計一打開的樣子：設定頁擺幾隻示範，麥克風還沒開。3D 在頁面接上之前先照這個擺 */
export const noiseOpening = (limit = DEFAULT_LIMIT) => ({ count: 0, alert: false, scares: 0, demo: true, level: 0, limit });
