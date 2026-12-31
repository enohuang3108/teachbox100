import { practiceUnit } from "@/components/practice-lite/unit";
import { defineLiteUnit } from "@/lib/gl/lite-unit";
import { SCENE, SCENE_SIZE } from "./generated/scene";

export const coinEquivalent = defineLiteUnit(practiceUnit("coin-equivalent", SCENE, SCENE_SIZE));
