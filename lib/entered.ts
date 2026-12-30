/** 這一頁是什麼時候按下去的（performance.now()）；直接開網址是 0。換頁開始時由 instrumentation-client.ts 記 */
export let enteredAt = 0;
export const noteEntered = () => {
  enteredAt = performance.now();
};
