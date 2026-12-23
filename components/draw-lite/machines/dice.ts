// 骰子托盤：怎麼擺、怎麼滾在 lib/draw/dice-tray.ts，骰面的字由主執行緒畫（words/dice.ts），六顆共用六張。
import { createTray, type DiceView } from "@/lib/draw/dice-tray";
import type { Node } from "@/lib/gl/node";
import type { BasicMat } from "@/lib/gl/renderer";
import type { MakeMachine } from "./types";

export type DiceMessage = { type: "dice" } & Omit<DiceView, "faces">;

export const diceMachine: MakeMachine = ({ textures, still }) => {
  const dice: { die: Node; pips: Node; words: Node }[] = [], tray = createTray();
  let loading = false, dirty = false;
  /** 軌跡 220 KB：看骰子時才抓，預熱時不抓（那時還沒有人送 dice-load） */
  function load(url: string) {
    if (loading || tray.loaded) return;
    loading = true;
    fetch(url).then((r) => { if (!r.ok) throw r.status; return r.json(); }).then((data) => tray.load(data.sets)).catch(() => {}).finally(() => { loading = false; });
  }
  return {
    roles: {
      die({ node, i }) {
        dice[i] = { die: node, pips: node.getObjectByName("pips")!, words: node.getObjectByName("words")! };
        for (let k = 0; k < 6; k++) { const [face] = node.getObjectByName(`face${k}`)!.draws; face.mat = { ...(face.mat as BasicMat), map: textures.slotOf(`face${k}`) }; }
      },
    },
    on: {
      "dice-load": ({ url }: { url: string }) => load(url),
      dice(view: DiceMessage) {
        if (!tray.set({ ...view, faces: [] }, still(), performance.now())) return;
        dice.forEach(({ die, pips, words }, i) => { die.visible = i < tray.count; die.scale.setScalar(tray.size); pips.visible = !tray.wordy; words.visible = tray.wordy; });
        dirty = true;
      },
    },
    step({ now }) {
      const busy = tray.step(now) || dirty; dirty = false;
      if (busy) tray.poses.forEach(({ p, q }, i) => { dice[i].die.position.set(...p); dice[i].die.setQuaternion(q); });
      return busy;
    },
  };
};
