// 同一條山路，3 關在水磨坊後直接挑戰巨人。
export const MONSTERS = [
  { key: "crab", name: "木柴蟹", color: "#b76b37" },
  { key: "sheep", name: "綿羊怪", color: "#fdefd2" },
  { key: "tree", name: "黃葉樹精", color: "#ffb72b" },
  { key: "wheel", name: "水車怪", color: "#37a6ac" },
  { key: "pebble", name: "小石精", color: "#bcab97" },
  { key: "gate", name: "石門衛兵", color: "#d5b692" },
] as const;

export const BOSS = { key: "giant", name: "山岳巨人" } as const;

const SHORT = MONSTERS.filter(({ key }) => key === "crab" || key === "tree" || key === "wheel");
export const lineup = (rounds: number) => rounds === 3 ? SHORT : MONSTERS;
export const foeName = (stage: number, monsters: number) =>
  stage >= monsters ? BOSS.name : lineup(monsters)[stage].name;
