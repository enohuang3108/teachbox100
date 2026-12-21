// 首頁地景的配色。模型一律寫原本的顏色，建場景時才照 theme 換；其他單元不吃這一份，不受影響。
// 名稱、順序與預設在 ../theme.ts；新增一套要兩邊都加。
import * as THREE from "three";

/** 亮度加減 l、往 c 混 k */
const lift = (hex, l) => "#" + new THREE.Color(hex).offsetHSL(0, 0, l).getHexString();
const blend = (hex, c, k) => "#" + new THREE.Color(hex).lerp(new THREE.Color(c), k).getHexString();

/**
 * 從十幾個主色推出整份換色表：左邊的色碼是模型裡寫的原色。
 * turf 是草皮正面、soil 是它的側邊，cap 是山頂與松樹頂，crown 是圓冠樹，band 是大富翁與抽籤兩座台子的那一圈
 */
function dye({ soil, turf, cliff, water, pine, cap, top = lift(pine, 0.07), crown, hill, snow, wood, iron, red, yellow, blue, navy, green, pink, stone, band }) {
  return {
    "#5fb088": soil, "#5fae8c": soil, "#80cba7": turf, "#7cc6a3": turf, "#76c49f": lift(turf, -0.028), "#86cfaa": lift(turf, 0.025), "#a66a4a": cliff, "#a66a4a right": blend(cliff, "#000000", 0.32),
    "#7fc4e8": water, "#9fd6f2": lift(water, 0.08), "#66b4de": lift(water, -0.07), "#d6f3fc": blend(water, "#ffffff", 0.82),
    "#3f9a6c": pine, "#4fae7d": lift(pine, 0.05), "#3f9a6c right": lift(pine, -0.06), "#4fb07c": top, "#63c18e": lift(top, 0.05), "#4fb07c right": lift(top, -0.07),
    "#9b6f4c": wood, "#9b6fc4": wood, "#8e9ee0": crown, "#b2bff2": lift(crown, 0.05), "#4c9a68": lift(pine, 0.1), "#6fbf88": lift(pine, 0.18),
    "#a79fc8": hill, "#b9b1d4": lift(hill, 0.06), "#cdc6e4": lift(hill, 0.12), "#c4bddc": lift(hill, 0.12), "#6f678f": blend(hill, "#000000", 0.62), "#484660": lift(iron, -0.04),
    "#ffffff": snow, "#e6e2f2": lift(snow, -0.07), "#cdc6dd": stone, "#c9bfe4": stone,
    "#a8744c": wood, "#c58a5f": lift(wood, 0.12), "#b98255": lift(wood, 0.12), "#935d40": lift(wood, -0.08),
    "#3b4560": iron, "#2c3449": lift(iron, -0.06), "#22203a": lift(iron, -0.08), "#17152b": lift(iron, -0.12),
    "#e2583a": red, "#d8432a": lift(red, -0.04), "#cb2108": lift(red, -0.04), "#f2c14e": yellow, "#f2b632": yellow, "#f8b003": yellow, "#f2a52e": blend(yellow, red, 0.22),
    "#4a86c9": blue, "#3f6fc4": navy, "#02569b": lift(navy, -0.04), "#bfe6f5": blend(water, "#ffffff", 0.7), "#2c7a4b": lift(green, -0.06), "#57ad7b": green, "#f09ab4": pink,
    "#3f8f6e": lift(pine, 0.02), "#3f8f6e right": lift(pine, -0.06), "#55aa86": green, "#4ea381": lift(green, -0.03),
    "#e5ac4c": band[0], "#c98a2e": lift(band[0], -0.12), "#d57f6f": band[1], "#b4574e": lift(band[1], -0.12),
    ...(cap && { "#4fb07c": cap, "#63c18e": cap, "#4fb07c right": lift(cap, -0.1) }),
  };
}

/**
 * palette 換色表；teams 兩座城堡（藍隊屋頂比火車與旗子的藍深一階，才有份量、也跟河水分得開）；shade 影子乘上去的顏色；trees 四種圓冠樹的顏色（哪裡是松樹、哪裡是圓冠樹每套都一樣，排法在 look.js）；
 * blocks 黃紅綠藍：漂浮方塊與火車載的貨；people 衣服；ground 貼地的沙地與草斑
 */
/** @type {Record<import("../theme").ThemeKey, any>} */
export const THEMES = {
  // 照秋天的比例調（OKLCH），草地與火車的彩度拉高到接近夏天，色系只留草地色、一個主角色與同一個藍綠；山是主角色的淺色版
  spring: {
    palette: dye({ soil: "#83b254", turf: "#acd771", cliff: "#8c5f53", water: "#87bfbf", pine: "#3a5f44", crown: "#f290a0", hill: "#edb8b7", snow: "#fff3ee", wood: "#9a6548", iron: "#514842", red: "#e9495c", yellow: "#fcc749", blue: "#33a2cd", navy: "#19759b", green: "#729d63", pink: "#f4a4ad", stone: "#f6dcd0", band: ["#fab6bb", "#e9495c"] }),
    teams: {
      red: { stone: "#efcfa6", stoneTop: "#f9e3c3", roof: "#e9495c", roofTop: "#f66470", flag: "#e9495c" },
      blue: { stone: "#e3e3d3", stoneTop: "#f5f3e6", roof: "#19759b", roofTop: "#4590b4", flag: "#33a2cd" },
      common: { iron: "#514842", wood: "#9a6548" },
    },
    shade: [0.78, 0.77, 0.7],
    trees: ["#f290a0", "#f9b1b9", "#e86f82", "#f290a0"], trunk: "#8a5743",
    blocks: ["#fcc749", "#e9495c", "#729d63", "#33a2cd"],
    people: { red: "#e9495c", orange: "#ee8f63", yellow: "#fcc749", blue: "#33a2cd", green: "#729d63", forest: "#3a5f44", cream: "#fdefd2", night: "#4a3028" },
    ground: { sand: "#f8c5c9", moss: "#95c460" },
  },
  // 模型原本的顏色：薄荷綠草地、紫色小山、紅藍城堡
  summer: {
    palette: {},
    shade: [0.7, 0.77, 0.75],
    trees: ["#4ea381", "#f2c14e", "#2f7a58", "#4ea381"], trunk: "#9b6f4c",
    blocks: ["#f8b003", "#e2583a", "#57ad7b", "#4a86c9"],
    people: { red: "#e2583a", orange: "#f2a52e", yellow: "#f2c14e", blue: "#4a86c9", green: "#4ea381", forest: "#2f7a58", cream: "#fff3dc", night: "#3b4560" },
    ground: { sand: "#ecdcb4", moss: "#69bb93" },
  },
  // 使用者給的插畫參考：黃綠草地、深綠樹叢、橘紅與芥末黃點綴。這一份定案了，逐色照抄，不走 dye
  autumn: {
    palette: {
    // 草地、崖壁、水
    "#5fb088": "#a5ae5c", "#80cba7": "#c9d07e", "#76c49f": "#c1c974", "#5fae8c": "#a5ae5c", "#7cc6a3": "#c9d07e", "#86cfaa": "#d2d88c",
    "#a66a4a": "#8b5a43", "#7fc4e8": "#6bc0c2", "#9fd6f2": "#8fd2ce", "#66b4de": "#57aeb2", "#d6f3fc": "#e8f6ec",
    // 樹、藤蔓
    "#3f9a6c": "#35563f", "#4fae7d": "#416749", "#4fb07c": "#3f6547", "#63c18e": "#4c7653", "#9b6f4c": "#96614a", "#3f9a6c right": "#2c4836", "#4fb07c right": "#355642",
    "#9b6fc4": "#96614a", "#8e9ee0": "#e46642", "#b2bff2": "#ec7a55", "#4c9a68": "#55783f", "#6fbf88": "#6f9650",
    // 山與石頭
    "#a79fc8": "#e3ad96", "#b9b1d4": "#efc3ac", "#cdc6e4": "#f8d9c6", "#c4bddc": "#f8d9c6", "#6f678f": "#a5624e", "#484660": "#4a322a",
    "#ffffff": "#fff6e6", "#e6e2f2": "#f6dfcb", "#cdc6dd": "#f3dcc4", "#c9bfe4": "#fbe3c8",
    // 木頭與鐵
    "#a8744c": "#9a6548", "#c58a5f": "#bd845c", "#b98255": "#bd845c", "#935d40": "#70472f", "#3b4560": "#514842", "#2c3449": "#3d3530", "#22203a": "#3a2c26", "#17152b": "#2c211c",
    // 紅、黃、藍
    "#e2583a": "#e46642", "#d8432a": "#db5837", "#cb2108": "#db5837", "#f2c14e": "#fcb44e", "#f2b632": "#fcb44e", "#f2a52e": "#f6a63e", "#f8b003": "#fcb44e",
    "#4a86c9": "#55b3ba", "#3f6fc4": "#3b8792", "#02569b": "#337d88", "#bfe6f5": "#dcf0e6", "#2c7a4b": "#5a7e42", "#57ad7b": "#6f9650", "#f09ab4": "#f3b79e",
    // 大富翁的 101
    "#3f8f6e": "#35563f", "#3f8f6e right": "#2c4836", "#55aa86": "#5a7e42", "#4ea381": "#668a4c",
  },
    teams: {
      red: { stone: "#ebc88c", stoneTop: "#f7deae", roof: "#e46642", roofTop: "#f08059", flag: "#e46642" },
      blue: { stone: "#e3e3d3", stoneTop: "#f5f3e6", roof: "#3b8792", roofTop: "#57a5ac", flag: "#55b3ba" },
      common: { iron: "#514842", wood: "#9a6548" },
    },
    shade: [0.76, 0.78, 0.68],
    trees: ["#55783f", "#e46642", "#fcb44e", "#36573f"], trunk: "#96614a",
    blocks: ["#fcb44e", "#e46642", "#6f9650", "#55b3ba"],
    people: { red: "#e46642", orange: "#f08a3c", yellow: "#fcb44e", blue: "#55b3ba", green: "#5a7e42", forest: "#35563f", cream: "#fdefd2", night: "#4a3028" },
    ground: { sand: "#efd399", moss: "#b4bc66" },
  },
  winter: {
    palette: dye({ soil: "#b4cad5", turf: "#eaf2f4", cliff: "#7997a9", water: "#7cc3dc", pine: "#2f6262", cap: "#f6fafa", crown: "#3f7a78", hill: "#93b0c3", snow: "#fbfdfd", wood: "#8a5a45", iron: "#3d4b5c", red: "#da4a3d", yellow: "#f8bd4e", blue: "#4a90bf", navy: "#2f6797", green: "#4f8f86", pink: "#f0a59a", stone: "#d5e1e7", band: ["#b9d3df", "#da4a3d"] }),
    teams: {
      red: { stone: "#ecd6b4", stoneTop: "#fbf3e6", roof: "#da4a3d", roofTop: "#ea6a5a", flag: "#da4a3d" },
      blue: { stone: "#cfdbe4", stoneTop: "#f5f9fb", roof: "#2f6797", roofTop: "#4a84b4", flag: "#4a90bf" },
      common: { iron: "#3d4b5c", wood: "#8a5a45" },
    },
    shade: [0.72, 0.8, 0.9],
    trees: ["#3f7a78", "#da4a3d", "#a9c6d3", "#2f6262"], trunk: "#7a4f3e",
    blocks: ["#f8bd4e", "#da4a3d", "#4f8f86", "#4a90bf"],
    people: { red: "#da4a3d", orange: "#f08a4a", yellow: "#f8bd4e", blue: "#4a90bf", green: "#4f8f86", forest: "#2f6262", cream: "#fbf3e6", night: "#34404f" },
    ground: { sand: "#cfe2ea", moss: "#dbe8ed" },
  },
  canyon: {
    palette: dye({ soil: "#dba362", turf: "#f2cd92", cliff: "#b75a3c", water: "#3fb4ae", pine: "#4a7a5f", crown: "#86a05c", hill: "#cd6c48", snow: "#f9e2bd", wood: "#8a4f36", iron: "#4c3b3c", red: "#cc4431", yellow: "#f8b840", blue: "#36a3a3", navy: "#24777d", green: "#7c9a56", pink: "#f0a37c", stone: "#f0d3ac", band: ["#e58a50", "#36a3a3"] }),
    teams: {
      red: { stone: "#e99f68", stoneTop: "#f7c48f", roof: "#b93a2b", roofTop: "#d0543f", flag: "#cc4431" },
      blue: { stone: "#f6e7cb", stoneTop: "#fff7e6", roof: "#35868c", roofTop: "#36949a", flag: "#36a3a3" },
      common: { iron: "#4c3b3c", wood: "#8a4f36" },
    },
    shade: [0.82, 0.7, 0.66],
    trees: ["#86a05c", "#f8b840", "#4a7a5f", "#86a05c"], trunk: "#7c4732",
    blocks: ["#f8b840", "#cc4431", "#7c9a56", "#36a3a3"],
    people: { red: "#cc4431", orange: "#ee8140", yellow: "#f8b840", blue: "#36a3a3", green: "#7c9a56", forest: "#3d6650", cream: "#fff1d8", night: "#45302f" },
    ground: { sand: "#f9dfb2", moss: "#e6b673" },
  },
  night: {
    palette: dye({ soil: "#3a4680", turf: "#5463a0", cliff: "#343b74", water: "#5fcbd6", pine: "#23777f", crown: "#7f8ee0", hill: "#7468ad", snow: "#f2eaff", wood: "#b0785c", iron: "#23264d", red: "#f55f4b", yellow: "#ffd069", blue: "#5aa9f2", navy: "#3f6fd0", green: "#4fb59b", pink: "#f79ab8", stone: "#a9a4d6", band: ["#ffd069", "#f55f4b"] }),
    teams: {
      red: { stone: "#f3dcb8", stoneTop: "#fff2da", roof: "#ee5340", roofTop: "#ff7761", flag: "#f55f4b" },
      blue: { stone: "#c9c9ef", stoneTop: "#e9e8ff", roof: "#3f6fd0", roofTop: "#5f8ce4", flag: "#5aa9f2" },
      common: { iron: "#23264d", wood: "#b0785c" },
    },
    shade: [0.66, 0.64, 0.86],
    trees: ["#4fb59b", "#f79ab8", "#ffd069", "#23777f"], trunk: "#8d6070",
    blocks: ["#ffd069", "#f55f4b", "#4fb59b", "#5aa9f2"],
    people: { red: "#f55f4b", orange: "#ff9d5c", yellow: "#ffd069", blue: "#5aa9f2", green: "#4fb59b", forest: "#23777f", cream: "#fff0e0", night: "#1f2147" },
    ground: { sand: "#7682bd", moss: "#4a5893" },
  },
};
