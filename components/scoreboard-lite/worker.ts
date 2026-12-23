// 計分板設定頁自己的引擎。打包：node scripts/launcher/build-worker.mjs scoreboard
import { scoreboardOpening } from "@/components/scoreboard/opening";
import { fieldPlace } from "@/components/scoreboard/place";
import { runPractice } from "@/components/practice-lite/world";

runPractice(fieldPlace, () => scoreboardOpening());
