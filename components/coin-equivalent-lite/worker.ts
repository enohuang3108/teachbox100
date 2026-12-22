// 等值換算自己的引擎。打包：node scripts/launcher/build-worker.mjs coin-equivalent
import { equivalentOpening } from "@/components/coin/opening";
import { balancePlace } from "@/components/coin/balance-place";
import { runPractice } from "@/components/practice-lite/world";

runPractice(balancePlace, equivalentOpening);
