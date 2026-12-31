import { practiceUnit } from "@/components/practice-lite/unit";
import { defineLiteUnit } from "@/lib/gl/lite-unit";
import { SCENE, SCENE_SIZE } from "./generated/scene";

export const coinChange = defineLiteUnit(practiceUnit("coin-change", SCENE, SCENE_SIZE));
