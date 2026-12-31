// 認識金錢分類頁自己的引擎。打包：node scripts/launcher/build-worker.mjs coin-hub
import { hubPlace } from "@/components/coin-hub/place";
import { runPractice } from "@/components/practice-lite/world";

runPractice(hubPlace, () => ({}));
