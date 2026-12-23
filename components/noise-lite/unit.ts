import { practiceUnit, setupView } from "@/components/practice-lite/unit";
import { defineLiteUnit } from "@/lib/gl/lite-unit";
import { SCENE, SCENE_SIZE } from "./generated/scene";

// 噪音計的舞台是自己的（NoiseStage）：剛好一個畫面高，下面留得比練習頁少
export const noise = defineLiteUnit(practiceUnit("noise", SCENE, SCENE_SIZE, () => setupView({ bottom: 8, minHeight: 0 })));
