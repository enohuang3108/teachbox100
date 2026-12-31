// 直接開網址與預熱時先開的小 worker（以字串帶在啟動程式裡，用 Blob 開）：先把畫布設成真正的大小、清一格、送出去，
// 引擎程式再接手，收過的訊息照順序補給它。
// 為什麼：畫布的第一格要在 React 主程式那段長任務（白板條件 0.3 秒）開始之前到主執行緒，畫布才掛得上。
// 等引擎程式開始跑才清多半趕不上，3D 畫好了也要等長任務結束才看得到。
import { pixelRatio } from "@/lib/three-quality";

/** 取 WebGL2 的設定：先開的 worker 與引擎（worker-shell.ts）要完全一樣，拿到的才是同一個 */
export const CONTEXT = { antialias: true, alpha: true, premultipliedAlpha: true };

/** 畫布的像素大小：主執行緒先算好交給小 worker，跟引擎自己算的（viewport.ts、首頁的 place）同一個公式 */
export function canvasPixels(v: { width: number; height: number; dpr: number }, cap: number, level: number): [number, number] {
  const ratio = pixelRatio({ ...v, cap, level });
  return [Math.max(1, Math.round(v.width * ratio)), Math.max(1, Math.round(v.height * ratio))];
}

/** 收到畫布、清完那一格才交接：引擎程式寫在 HTML 裡時一瞬間就到，先交接的話引擎會自己拿 WebGL2、清一格，慢 0.1 秒以上。
    60 毫秒的上限：主執行緒正忙時 requestAnimationFrame 不會來，不能一起卡住。
    引擎程式的網址用 {type:"code"} 送進來；抓不到就回報 no-code，畫布與收過的訊息都留著，等主執行緒再送一個 code */
export const FIRST_FRAME = `let q=[],code,busy=0,seen=0;
const fail=e=>postMessage({type:"fail",error:String(e&&e.stack||e)});
const go=()=>{if(!code||busy||!seen||!q)return;const a=q;q=null;try{importScripts(code);for(const data of a)onmessage({data})}catch(e){fail(e)}};
onmessage=({data:d})=>{if(d.type==="code"){if(d.url.startsWith("blob:")){code=d.url;go();return}
fetch(d.url,{priority:"high"}).then(r=>{if(!r.ok)throw r.status;return r.blob()}).then(b=>{code=URL.createObjectURL(new Blob([b],{type:"text/javascript"}));go()}).catch(e=>postMessage({type:"no-code",error:String(e)}));return}
if(d.type==="dispose")return close();
q.push(d);if(d.type!=="canvas")return;seen=1;if(!d.pixels)return go();
const c=d.canvas;[c.width,c.height]=d.pixels;const g=c.getContext("webgl2",${JSON.stringify(CONTEXT)});if(!g)return go();
g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);self.firstFrame=busy=1;postMessage({type:"cleared"});
const next=()=>{if(busy){busy=0;go()}};setTimeout(next,60);
requestAnimationFrame(()=>{const m=new MessageChannel;m.port1.onmessage=()=>{m.port1.close();next()};m.port2.postMessage(0)})}`;
