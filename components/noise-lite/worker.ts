// 噪音計自己的引擎。打包：node scripts/launcher/build-worker.mjs noise
import { noiseOpening } from "@/components/noise/opening";
import { meadowPlace } from "@/components/noise/place";
import { runPractice } from "@/components/practice-lite/world";

runPractice(meadowPlace, () => noiseOpening());
