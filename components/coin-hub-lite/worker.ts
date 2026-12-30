// 認識金錢分類頁自己的引擎。打包：node scripts/launcher/build-worker.mjs coin-hub
import { hubPlace } from "@/components/coin-hub/place";
import { runPractice } from "@/components/practice-lite/world";

// 火車、小人、羊每格都在動，其他都不動：影子只補會動的
runPractice(Object.assign(hubPlace, { bakeShadow: true }), () => ({}));
