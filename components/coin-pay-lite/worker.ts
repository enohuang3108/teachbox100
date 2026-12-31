// 付款自己的引擎。打包：node scripts/launcher/build-worker.mjs coin-pay
import { runPractice } from "@/components/practice-lite/world";
import { payOpening } from "@/components/shop/opening";
import { payPlace } from "@/components/shop/place";

runPractice(payPlace, payOpening);
