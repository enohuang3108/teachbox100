// 噪音計自己的引擎。打包：node scripts/launcher/build-worker.mjs noise
import { noiseOpening } from "@/components/noise/opening";
import { meadowPlace } from "@/components/noise/place";
import { runPractice } from "@/components/practice-lite/world";
import { createAnimalPacks } from "@/components/home/islands/animals/packs";

const packs = createAnimalPacks();
// 換季節只重建佈景，保留這輪抽籤、位置和麥克風送來的最新狀態。
const session = {};
runPractice((ctx) => meadowPlace(ctx, { ready: packs.ready, session }), () => noiseOpening(), packs);
