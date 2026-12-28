/** 收代碼、s/代碼或整串網址；代碼大小寫不同就是不同連結，原樣保留 */
export const shareCodeFrom = (input: string) =>
  input.trim().match(/(?:^|\/)([A-Za-z0-9]{8})\/?$/)?.[1] ?? null;

/** 從 /s/<代碼> 導到單元頁時，網址 # 後面的樣子 */
export const SHARE_REF = "share=";
export const shareRefFrom = (hash: string) =>
  hash.startsWith(`#${SHARE_REF}`) ? shareCodeFrom(hash.slice(SHARE_REF.length + 1)) : null;
