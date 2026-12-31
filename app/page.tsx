import { HomeLiteCanvas } from "@/components/home-lite/HomeLiteCanvas";
import { HomePage } from "@/components/home/HomePage";

// 畫布從這裡傳進去：HomeStage 跟著共用元件出現在每一頁，直接 import 的話 worker 程式碼會進每一頁的 JS
export default function Home() {
  return <HomePage lite scene={<HomeLiteCanvas />} />;
}
