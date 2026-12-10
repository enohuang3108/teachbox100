/** 每個人一個彈珠與路線的顏色，依名單順序輪流；3D 彈珠台與平面格子共用，所以是實色。只用在彈珠、線條與邊框，不拿來當文字色 */
export const PATH_COLORS = [
  "#d8402a",
  "#2b78c5",
  "#f2b632",
  "#3d8b48",
  "#e5679f",
  "#1b9aa0",
  "#8a5230",
  "#2b3a5c",
];
export const colorOf = (player: number) =>
  PATH_COLORS[player % PATH_COLORS.length];

const WHITE = "#fffaf0";
/** 每個人的彈珠都不一樣：前八個是色球白腰帶，再八個是整顆色球，之後是白球色腰帶 */
export const ballOf = (player: number) => {
  const color = colorOf(player);
  const style = Math.floor(player / PATH_COLORS.length) % 3;
  return { body: style === 2 ? WHITE : color, band: style === 0 ? WHITE : color };
};
