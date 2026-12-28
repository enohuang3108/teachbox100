// 每一關的場景配色：沿用首頁六套（components/home/islands/themes.js）的草地、樹、山色，火車與車站不換色，換關時才認得出是同一台。
import type { ThemeKey } from "@/lib/rail-rush/game";

export interface Theme {
  ground: { light: string; dark: string };
  /** 四個顏色由下往上；第一個也是霧的顏色 */
  sky: [string, string, string, string];
  /** 換色表：左邊是 models.ts 裡樹石寫的原色 */
  dye: Record<string, string>;
  /** 淺水、深水、岸邊、岸下的土壁、水紋、荷葉（冬天是浮冰）、荷花（空的就不開）、蘆葦、水邊小石頭 */
  water: Record<"shallow" | "deep" | "bank" | "wall" | "glint" | "float" | "bloom" | "reed" | "pebble", string>;
  /** 高山由下往上三層；比石頭深，才看得出挖不動 */
  peak: Record<"dark" | "light" | "snow", string>;
  /** 工具頭的顏色，要跟地面、石頭分得開 */
  tool: string;
  /** 地面很淺：放鐵軌的「＋」改用深色 */
  pale?: boolean;
}

/** 樹幹、松樹兩層、圓樹兩球、高瘦樹、石頭兩色 */
const dye = (trunk: string, pine: [string, string], round: [string, string], tall: string, rock: [string, string]) => ({
  "#9b6f4c": trunk, "#3f9a6c": pine[0], "#4fb07c": pine[1], "#62b56c": round[0], "#7cc67a": round[1], "#4aa874": tall, "#b9b1d4": rock[0], "#d3cde9": rock[1],
});
const IRON = "#3b4560";

export const THEMES: Record<ThemeKey, Theme> = {
  // 模型原本的顏色
  summer: { water: { shallow: "#8ed3ea", deep: "#4fa9d6", bank: "#f0e2b8", wall: "#5f9a74", glint: "#d9f3fb", float: "#5bb57a", bloom: "#f7b6c8", reed: "#5aa06a", pebble: "#cfc8e0" },
    peak: { dark: "#8f87b4", light: "#aca5cd", snow: "#ffffff" }, ground: { light: "#80cba7", dark: "#76c29e" }, sky: ["#d3ecea", "#d3ecea", "#a9d8e8", "#7fc0e0"], dye: {}, tool: IRON },
  spring: {
    water: { shallow: "#a5dcdc", deep: "#63b7c4", bank: "#fbe3cb", wall: "#86a552", glint: "#e6f7f5", float: "#7fb95a", bloom: "#f9b1c4", reed: "#6f9a48", pebble: "#f0cfc9" },
    peak: { dark: "#c08a95", light: "#dba9ad", snow: "#fff6f1" }, ground: { light: "#acd771", dark: "#a2ce67" }, sky: ["#fbeae6", "#fbeae6", "#cfe6ea", "#9ccfdc"], tool: IRON, pale: true,
    dye: dye("#8a5743", ["#3a5f44", "#4a7355"], ["#f290a0", "#f9b1b9"], "#e86f82", ["#edb8b7", "#f8d5d2"]),
  },
  autumn: {
    water: { shallow: "#8fd0c6", deep: "#4aa3a6", bank: "#f3dba6", wall: "#9a9a58", glint: "#d8f1ea", float: "#8fa84f", bloom: "#fcb44e", reed: "#a88a45", pebble: "#eac6b0" },
    peak: { dark: "#b27a68", light: "#cf9a84", snow: "#fff4e4" }, ground: { light: "#c9d07e", dark: "#c1c974" }, sky: ["#fbeed6", "#fbeed6", "#d5e6dc", "#8fd2ce"], tool: IRON, pale: true,
    dye: dye("#96614a", ["#35563f", "#3f6547"], ["#e46642", "#ec7a55"], "#fcb44e", ["#e3ad96", "#f8d9c6"]),
  },
  winter: {
    water: { shallow: "#b4e0ee", deep: "#6fb8d6", bank: "#ffffff", wall: "#a9c4d2", glint: "#eefafd", float: "#ffffff", bloom: "", reed: "#8fa9a0", pebble: "#cfdfe8" },
    peak: { dark: "#64859c", light: "#86a5b9", snow: "#ffffff" }, ground: { light: "#eaf2f4", dark: "#dfeaee" }, sky: ["#f1f6f8", "#f1f6f8", "#cfe2ea", "#9fc8da"], tool: IRON, pale: true,
    dye: dye("#7a4f3e", ["#2f6262", "#f6fafa"], ["#3f7a78", "#a9c6d3"], "#da4a3d", ["#93b0c3", "#b9cedb"]),
  },
  canyon: {
    water: { shallow: "#7fd6c8", deep: "#35a7a2", bank: "#fbe6bd", wall: "#c98a55", glint: "#d3f5ec", float: "#6fa968", bloom: "#f79a7c", reed: "#8a9a52", pebble: "#eab78c" },
    peak: { dark: "#a8492f", light: "#c4603f", snow: "#fbe3c0" }, ground: { light: "#f2cd92", dark: "#ebc384" }, sky: ["#fbe6c4", "#fbe6c4", "#cfe3d6", "#86c9c4"], tool: IRON, pale: true,
    dye: dye("#7c4732", ["#4a7a5f", "#5c8f72"], ["#86a05c", "#9bb46f"], "#f8b840", ["#cd6c48", "#df8a63"]),
  },
  night: {
    water: { shallow: "#7ad9e0", deep: "#3ea2c4", bank: "#8a96cf", wall: "#3a447f", glint: "#d6fbfb", float: "#4fb59b", bloom: "#f79ab8", reed: "#5fae9f", pebble: "#a9a4d6" },
    peak: { dark: "#6a60a6", light: "#867cc0", snow: "#f2eaff" }, ground: { light: "#5463a0", dark: "#4c5a96" }, sky: ["#7682bd", "#7682bd", "#4a5893", "#343b74"], tool: "#ffd069",
    dye: dye("#8d6070", ["#23777f", "#2f8d94"], ["#4fb59b", "#6cc9b0"], "#f79ab8", ["#8f84c4", "#aba2d8"]),
  },
};
