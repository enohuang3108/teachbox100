import { HomePage } from "@/components/home/HomePage";
import { HomeLiteCanvas } from "@/components/home-lite/HomeLiteCanvas";

// 首頁換成自己的引擎（實驗中，components/home-lite/）：版面與文字同一份，3D 不載 three.js、沒有靜態圖。
// 畫布從這裡傳進去：HomeStage 跟著共用元件出現在每一頁，直接 import 的話 worker 程式碼會進每一頁的 JS
export default function HomeLite() {
  return <HomePage lite scene={<HomeLiteCanvas />} />;
}
