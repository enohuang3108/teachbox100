// 一番賞的抽籤攤（three.js 版是 components/draw/ichiban-board.js、ticket.js）。棚子與斜台已經匯出（role: "stall"）；台上的籤、拿下來撕還沒搬。
//
// 接手的人：
// - 攤子的節點底下有 "board"（斜面，籤的座標從這裡算）、"holes"（籤底下的影子，重複擺放）、"sign0–2"（招牌的字，這裡已經接好）。
// - 台上的籤：planeGeo(TICKET.w, TICKET.h, 上下範圍) ＋ basic 材質的 alphaTest，圖是 /images/ichiban/tickets.webp（worker 裡抓，網址要完整，主執行緒用 "ticket-load" 送）。
// - 拿下來的：lib/gl/glb.ts 讀 /3d_model/ichiban-crayon.glb、morphGeo 混合 20 個變形、materials.ts 的 physicalMat（材質是 MeshPhysicalMaterial，
//   燈跟著鏡頭轉用 aimAt）與 revealMat（獎項的字）。用法與跟 three.js 的比對在 scripts/launcher/check-gl.ts。
// - 整座攤子在看彈珠台時會縮小收掉，那段在 worker.ts。
import type { IchibanView } from "@/components/draw/types";
import type { Node } from "@/lib/gl/node";
import type { BasicMat } from "@/lib/gl/renderer";
import type { MakeMachine } from "./types";

/** prize 的字由主執行緒畫好另外送（words/ichiban.ts） */
export type IchibanMessage = { type: "ichiban" } & Omit<IchibanView, "prize"> & { hasPrize: boolean };

export const ichibanMachine: MakeMachine = ({ textures }) => {
  let stall: Node | null = null, view: IchibanMessage | null = null, torn = 0, lift: number | null = null;
  return {
    roles: {
      stall({ node }) {
        stall = node;
        for (let i = 0; i < 3; i++) { const [sign] = node.getObjectByName(`sign${i}`)!.draws; sign.mat = { ...(sign.mat as BasicMat), map: textures.slotOf(`sign${i}`) }; }
        const [holes] = node.getObjectByName("holes")!.draws; holes.instances!.count = 0; // 位置照剩幾張排（boardLayout），還沒搬
      },
    },
    on: {
      ichiban: (data: IchibanMessage) => { view = data; },
      /** 要玩了：抓會撕開的模型與籤的貼圖（完整網址） */
      "ticket-load": (_: { model: string; sheet: string }) => {},
      /** 撕開幾成 */
      peel: ({ k }: { k: number }) => { torn = k; },
    },
    step() { void stall; void view; void torn; void lift; return false; },
    /** 拿下來的那張跟著鏡頭走：鏡頭定好才擺。票多寬用 components/draw/layout.ts 的 ticketWidth */
    follow: () => false,
    pick: () => null,
    lift(index) { lift = index; },
  };
};
