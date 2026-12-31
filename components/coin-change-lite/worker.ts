// 找零自己的引擎。打包：node scripts/launcher/build-worker.mjs coin-change
import { changeOpening } from "@/components/coin/opening";
import { tillPlace } from "@/components/coin/till-place";
import { runPractice } from "@/components/practice-lite/world";

runPractice(tillPlace, changeOpening);
