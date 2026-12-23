/** 木牌上寫的字；還沒打開的是「？」 */
export const labelOf = (label: string | null | undefined) => label?.replace(/\s/g, "") ?? "？";

/** 自己的引擎：主執行緒畫好傳給 worker，寫這個字的貼圖叫什麼名字 */
export const tagOf = (text: string) => `tag:${text}`;
