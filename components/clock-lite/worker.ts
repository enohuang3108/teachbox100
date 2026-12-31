// 時鐘自己的引擎。打包：node scripts/launcher/build-worker.mjs clock
import { clockOpening } from "@/components/clock/opening";
import { clockPlace } from "@/components/clock/place";
import { runPractice } from "@/components/practice-lite/world";

runPractice(clockPlace, clockOpening);
