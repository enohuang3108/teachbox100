// 抽籤轉盤：照 components/draw/engine.js 的 buildWheel。盤面的字由主執行緒畫（words/wheel.ts）。
import { paintFace } from "@/components/draw/faces";
import { flickAt, pegAt, spinAt, type Spin } from "@/components/draw/layout";
import { identity } from "@/lib/gl/math";
import type { Node } from "@/lib/gl/node";
import type { BasicMat, Draw } from "@/lib/gl/renderer";
import type { MakeMachine } from "./types";

export interface WheelMessage { type: "wheel"; count: number; rotation: number; ms: number }
const DEG = Math.PI / 180;

export const wheelMachine: MakeMachine = ({ textures, still }) => {
  let wheel: Node, pivot: Node, pegs: Draw;
  let spin: Spin = { from: 0, to: 0, at: 0, ms: 0 }, angle = 0, flick = 0, count = 1, pegged = false, dirty = false;

  /** 名單還沒到之前先擺一個沒有字的盤面 */
  function plain() { const canvas = new OffscreenCanvas(512, 512); paintFace(canvas.getContext("2d")!, Array(6).fill(""), "sans-serif", 512); return canvas; }
  function setPegs(n: number) {
    count = Math.max(1, n); pegged = n > 1;
    const inst = pegs.instances!; inst.count = pegged ? count : 0; inst.matrices = new Float32Array(count * 16);
    for (let i = 0; i < count; i++) { const m = identity(); [m[12], m[13], m[14]] = pegAt(i, count); inst.matrices.set(m, i * 16); }
    pegs.dirty = true; dirty = true;
  }
  return {
    roles: {
      wheel({ node }) {
        wheel = node;
        const face = node.getObjectByName("face")!.draws[0];
        face.mat = { ...(face.mat as BasicMat), map: textures.slotOf("wheel", plain()), opaque: true };
        pegs = node.getObjectByName("pegs")!.draws[0]; pegs.bounds = undefined;
        setPegs(6);
      },
      pointer({ node }) { pivot = node; },
    },
    on: {
      wheel({ count: n, rotation, ms }: WheelMessage) {
        if (n !== (pegged ? count : -1)) setPegs(n);
        if (rotation !== spin.to) spin = { from: angle, to: rotation, at: performance.now(), ms: still() ? 0 : ms };
      },
    },
    step({ now, dt }) {
      let busy = dirty; dirty = false;
      if (now < spin.at + spin.ms || angle !== spin.to) { angle = spinAt(spin, now); busy = true; }
      const was = flick, want = pegged ? flickAt(angle, count) : 0;
      flick += (want - flick) * (1 - Math.exp(-dt * 40));
      // 指針自己彈回去時鏡頭可能已經停了（手機一露出來就位）：沒停穩就繼續畫
      if (Math.abs(flick - was) > 1e-3) busy = true;
      if (busy) { wheel.rotation.z = -angle * DEG; pivot.rotation.z = flick; }
      return busy;
    },
  };
};
