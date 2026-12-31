import { createShapePacks } from "@/lib/gl/shape-packs";
import files from "./generated/packs.json";

export const createAnimalPacks = () => createShapePacks(files);
