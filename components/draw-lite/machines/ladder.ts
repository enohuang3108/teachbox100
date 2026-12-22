// 爬格子的彈珠台（three.js 版是 components/draw/ladder-tubes.js）。還沒搬：訊息都已經送到這裡，還沒有東西可以畫。
//
// 接手的人：
// - 管子怎麼接、彈珠怎麼動在 lib/ladder/tubes.ts（純函式），直接用。
// - 每局重蓋的形狀用 lib/gl/quantize.ts 的 geoOf(shape, 舊的)；玻璃用 lib/gl/materials.ts 的 glassMat 配 depthOnly 的先寫深度（order 1、2）；
//   走過的路用 Draw.range。三個的用法都在 scripts/launcher/check-gl.ts。
// - 不會每局變的（拉桿、木牌、彈珠）在 ladder-tubes.js 的 exports() 加 dyn，這裡用 roles 認領；重新匯出：export-unit.mjs draw。
// - 節點不是從場景檔來的，自己 new Node() 再 host.stage().spawn(node, 台座的世界矩陣)。
// - 木牌的字在 words/ladder.ts 畫，這裡 textures.slotOf(名字)。
import type { LadderView } from "@/components/draw/types";
import type { MakeMachine } from "./types";

export interface LadderMessage { type: "ladder"; view: LadderView | null }

export const ladderMachine: MakeMachine = ({ post }) => {
  let players = 2, play: LadderView | null = null, hand = 0;
  const landed = new Set<number>();
  return {
    on: {
      /** 還沒開始時擺幾個人 */
      players: ({ count }: { count: number }) => { players = count; },
      /** 遊戲中：started 要發射的、done 已經揭曉的；null 是沒在玩 */
      ladder: ({ view }: LadderMessage) => { play = view; if (!view?.started.length) landed.clear(); },
      /** 手拉了彈簧幾成；變成 0 就是放開 */
      pull: ({ k }: { k: number }) => { hand = k; },
    },
    step({ shot }) {
      void players; void hand;
      // 還沒有彈珠可以滾：發射的直接算到底，頁面的流程才走得完。搬好之後改成 play() 回傳的 landed
      if (shot !== "ladder:play" || !play) return false;
      const fresh = play.started.filter((p) => !landed.has(p) && !play!.done.includes(p));
      if (fresh.length) { fresh.forEach((p) => landed.add(p)); post({ type: "land", players: fresh }); }
      return false;
    },
    /** ladder-tubes.js 的 frame：人多時鏡頭跟著彈珠走 */
    focus: () => null,
    /** ladder-tubes.js 的 lever() 與 mouth() */
    handle: () => null,
  };
};
