/** 每個人一個石頭與路線的顏色，依名單順序輪流；3D 山壁與平面格子共用，所以是實色。只用在石頭、線條與邊框，不拿來當文字色 */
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
