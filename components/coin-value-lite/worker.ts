// 計算金錢自己的引擎。打包：node scripts/launcher/build-worker.mjs coin-value
import { valueOpening } from "@/components/coin/opening";
import { picnicPlace } from "@/components/coin/picnic-place";
import { runPractice } from "@/components/practice-lite/world";

runPractice(picnicPlace, valueOpening);
