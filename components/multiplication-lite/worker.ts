// 九九乘法自己的引擎。打包：node scripts/launcher/build-worker.mjs multiplication
import { multiplicationOpening } from "@/components/multiplication/opening";
import { farmPlace } from "@/components/multiplication/place";
import { runPractice } from "@/components/practice-lite/world";

runPractice(farmPlace, multiplicationOpening);
