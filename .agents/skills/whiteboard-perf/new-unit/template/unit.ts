// __title__的自己引擎（主執行緒這一側）。會打進 HTML 的啟動程式：只能 import 小東西，不能碰 React、worker、大資料
import { defineLiteUnit, setupPageView } from "@/lib/gl/lite-unit";

// view 是 React 起來之前就要算得出來的版面：畫布不是「鋪滿 svh、右邊設定卡」就自己寫一個，跟 __Pascal__Canvas 的 className 對得上。
// 第一格要知道的設定（格數、配色）加 init: () => ({ … }) 從 localStorage 讀，跟著 init 訊息進 worker
export const __camel__ = defineLiteUnit({ name: "__unit__", view: setupPageView });
