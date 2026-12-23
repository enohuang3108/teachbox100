// 購物自己的引擎。打包：node scripts/launcher/build-worker.mjs coin-buy
import { buyOpening } from "@/components/shop/opening";
import { buyPlace } from "@/components/shop/place";
import { runPractice } from "@/components/practice-lite/world";

runPractice(buyPlace, buyOpening);
