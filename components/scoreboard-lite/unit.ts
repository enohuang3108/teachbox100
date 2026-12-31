import { practiceUnit, setupView } from "@/components/practice-lite/unit";
import { defineLiteUnit } from "@/lib/gl/lite-unit";
import { SCENE, SCENE_SIZE } from "./generated/scene";

// 計分板的設定頁（FieldStage）：剛好一個畫面高
export const scoreboard = defineLiteUnit(practiceUnit("scoreboard", SCENE, SCENE_SIZE, () => setupView({ bottom: 8, minHeight: 0 })));
