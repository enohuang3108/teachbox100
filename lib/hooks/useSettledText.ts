import { useEffect, useState } from "react";

/** 正在輸入框打字時，停下 wait 毫秒才跟上；按按鈕換掉整份（選班級、恢復預設）就馬上換 */
export function useSettledText(text: string, wait: number) {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const typing = document.activeElement?.tagName === "TEXTAREA";
    const timer = setTimeout(() => setSettled(text), typing ? wait : 0);
    return () => clearTimeout(timer);
  }, [text, wait]);
  return settled;
}
