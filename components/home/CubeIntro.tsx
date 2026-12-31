import "./cube-intro.css";
import { HIDDEN, INTRO_STYLE_ID } from "@/components/home/intro";

/**
 * 開場方塊：等首頁 3D 時，方塊在字的基線上彈跳換色；3D 好了就停下、滑進最後一個 0，字一個個浮現（islands/cube-intro.js）。
 * 預設藏著，由 CubeIntroSwitch 決定這次要不要播
 */
export function CubeIntro() {
  return (
    <div className="cube-intro" data-home="intro" aria-hidden>
      <p className="cube-word">
        {[..."TeachBox10"].map((c, i) => (
          <span key={i}>{c}</span>
        ))}
        <span data-slot>0</span>
      </p>
    </div>
  );
}

// 跟 HomeScene 的 worthTrying 同一套門檻：跑不動 3D 的裝置不用等，直接看靜態圖。
// 每個分頁只播第一次；自動化測試、要求減少動態效果時不播
const decide = `(function(){try{
var n=navigator,c=n.connection;
if(sessionStorage.tbIntro||n.webdriver||matchMedia("(prefers-reduced-motion: reduce)").matches||(c&&c.saveData)||(n.deviceMemory||8)<=2||(n.hardwareConcurrency||8)<=2||!window.WebGL2RenderingContext)return;
sessionStorage.tbIntro=1;
var s=document.createElement("style");
s.id="${INTRO_STYLE_ID}";
s.textContent=".cube-intro{display:block}.home-label{visibility:hidden}"+${JSON.stringify(HIDDEN)}+"{opacity:0;visibility:hidden}";
document.head.append(s)}catch(e){}})()`;

/** 這次要不要播。開關是插進 head 的一段 style，React 不管那裡，hydrate 不會對不上 */
export function CubeIntroSwitch() {
  return <script dangerouslySetInnerHTML={{ __html: decide }} />;
}
