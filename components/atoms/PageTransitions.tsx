"use client";

/**
 * 只給 app/layout.tsx 用。別在 layout 直接 import 套件：首頁也用到同一個模組（連結元件），
 * 打包時會把它記在首頁那包底下，每一頁一打開就先下載首頁的程式（58 KB，白板與慢網路的 3D 晚 0.02–0.1 秒）。
 */
export { ViewTransitions as PageTransitions } from "next-view-transitions";
