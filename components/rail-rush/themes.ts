// 每一關的場景配色：沿用首頁六套（components/home/islands/themes.js）的草地、樹、山色，火車與車站不換色，換關時才認得出是同一台。
import type { ThemeKey } from "@/lib/rail-rush/game";

export interface Theme {
  ground: { light: string; dark: string };
  /** 四個顏色由下往上；第一個也是霧的顏色 */
  sky: [string, string, string, string];
  /** 換色表：左邊是 models.ts 裡樹石寫的原色 */
  dye: Record<string, string>;
  /** 水面、水面的亮紋、岸邊 */
  water: { top: string; glint: string; bank: string };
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
  summer: { water: { top: "#66b4de", glint: "#9fd6f2", bank: "#ecdcb4" }, ground: { light: "#80cba7", dark: "#76c29e" }, sky: ["#d3ecea", "#d3ecea", "#a9d8e8", "#7fc0e0"], dye: {}, tool: IRON },
  spring: {
    water: { top: "#6fb9c4", glint: "#b5e0e2", bank: "#f8dcc4" }, ground: { light: "#acd771", dark: "#a2ce67" }, sky: ["#fbeae6", "#fbeae6", "#cfe6ea", "#9ccfdc"], tool: IRON, pale: true,
    dye: dye("#8a5743", ["#3a5f44", "#4a7355"], ["#f290a0", "#f9b1b9"], "#e86f82", ["#edb8b7", "#f8d5d2"]),
  },
  autumn: {
    water: { top: "#57aeb2", glint: "#8fd2ce", bank: "#efd399" }, ground: { light: "#c9d07e", dark: "#c1c974" }, sky: ["#fbeed6", "#fbeed6", "#d5e6dc", "#8fd2ce"], tool: IRON, pale: true,
    dye: dye("#96614a", ["#35563f", "#3f6547"], ["#e46642", "#ec7a55"], "#fcb44e", ["#e3ad96", "#f8d9c6"]),
  },
  winter: {
    water: { top: "#7cc3dc", glint: "#c8e9f3", bank: "#b9cedb" }, ground: { light: "#eaf2f4", dark: "#dfeaee" }, sky: ["#f1f6f8", "#f1f6f8", "#cfe2ea", "#9fc8da"], tool: IRON, pale: true,
    dye: dye("#7a4f3e", ["#2f6262", "#f6fafa"], ["#3f7a78", "#a9c6d3"], "#da4a3d", ["#93b0c3", "#b9cedb"]),
  },
  canyon: {
    water: { top: "#3fb4ae", glint: "#8bdad2", bank: "#d99a5e" }, ground: { light: "#f2cd92", dark: "#ebc384" }, sky: ["#fbe6c4", "#fbe6c4", "#cfe3d6", "#86c9c4"], tool: IRON, pale: true,
    dye: dye("#7c4732", ["#4a7a5f", "#5c8f72"], ["#86a05c", "#9bb46f"], "#f8b840", ["#cd6c48", "#df8a63"]),
  },
  night: {
    water: { top: "#5fcbd6", glint: "#b4f0f2", bank: "#7682bd" }, ground: { light: "#5463a0", dark: "#4c5a96" }, sky: ["#7682bd", "#7682bd", "#4a5893", "#343b74"], tool: "#ffd069",
    dye: dye("#8d6070", ["#23777f", "#2f8d94"], ["#4fb59b", "#6cc9b0"], "#f79ab8", ["#8f84c4", "#aba2d8"]),
  },
};
