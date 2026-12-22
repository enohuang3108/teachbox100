// 直接開網址時先開的小 worker（以字串帶在啟動程式裡，用 Blob 開）：引擎程式還在下載，先把畫布設成真正的大小、
// 清一格、送出去；引擎程式到了再接手，收過的訊息照順序補給它。
// 為什麼：畫布的第一格要在 React 主程式那段長任務（白板條件 0.3 秒）開始之前到主執行緒，畫布才掛得上。
// 等引擎程式（約 70 KB）下載完才清，多半趕不上，3D 畫好了也要等長任務結束才看得到。
import { pixelRatio } from "@/lib/three-quality";

/** 取 WebGL2 的設定：先開的 worker 與引擎（worker-shell.ts）要完全一樣，拿到的才是同一個 */
export const CONTEXT = { antialias: true, alpha: true, premultipliedAlpha: true };

/** 畫布的像素大小：主執行緒先算好交給小 worker，跟引擎自己算的（viewport.ts、首頁的 place）同一個公式 */
export function canvasPixels(v: { width: number; height: number; dpr: number }, cap: number, level: number): [number, number] {
  const ratio = pixelRatio({ ...v, cap, level });
  return [Math.max(1, Math.round(v.width * ratio)), Math.max(1, Math.round(v.height * ratio))];
}

export const firstFrameWorker = (url: string) => `let q=[],code,busy=0;
const fail=e=>postMessage({type:"fail",error:String(e&&e.stack||e)});
const go=()=>{if(!code||busy||!q)return;const a=q;q=null;try{importScripts(code);for(const data of a)onmessage({data})}catch(e){fail(e)}};
onmessage=({data:d})=>{q.push(d);if(d.type!=="canvas"||!d.pixels)return;
const c=d.canvas;[c.width,c.height]=d.pixels;const g=c.getContext("webgl2",${JSON.stringify(CONTEXT)});if(!g)return;
g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);self.firstFrame=busy=1;
requestAnimationFrame(()=>{const m=new MessageChannel;m.port1.onmessage=()=>{m.port1.close();busy=0;go()};m.port2.postMessage(0)})};
fetch(${JSON.stringify(url)},{priority:"high"}).then(r=>{if(!r.ok)throw r.status;return r.blob()}).then(b=>{code=URL.createObjectURL(new Blob([b],{type:"text/javascript"}));go()}).catch(fail)`;
