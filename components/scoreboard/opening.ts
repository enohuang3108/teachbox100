/** 計分板一打開的樣子：預設四組。3D 在頁面接上之前先照這個擺。scores 是 null 時記分牌自己輪流翻 */
export const scoreboardOpening = (count = 4) => ({ count, scores: null as number[] | null });
