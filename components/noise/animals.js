// 草地的抽籤、毛色與步態獨立於各單元共用的動物骨架。
import { writeBatch } from "@/components/home/islands/animals/rig";
import { folk } from "@/components/home/islands/folk";
import { BEASTS, SPECIES } from "@/lib/noise/meadow";

const DARKER = { sheep: "#6d5a55", rabbit: "#a9adb8" };

export function createAnimals(K, root, beasts = BEASTS) {
  const F = folk(K, root);
  function add({ kind, size, coat }, slot) {
    const a = F.animal(kind, [0, 0, 0], 0, { size });
    a.slot = slot;
    if (coat) a.tint = DARKER[kind];
  }
  beasts.forEach((b, i) => {
    add(b, i);
    if (b.alternate) add({ ...b, kind: b.alternate, coat: undefined }, i);
  });
  const { actors, sets } = F.build({ manual: true, compact: true });
  for (const { list } of sets) {
    for (const n of list) {
      const a = n.actor;
      if (a.tint && (a.sheep ? n.o === a.body.children[0] : !a.legs.includes(n.o))) n.color = a.tint;
    }
  }

  return {
    draw(poses, t, still) {
      for (const a of actors) {
        const i = a.slot, p = poses[i];
        a.active = p.visible && (p.kind ?? beasts[i].kind) === a.kind;
        if (!a.active) continue;
        a.root.position.set(p.x, p.y, p.z);
        a.root.rotation.set(0, p.turn, p.slope);
        a.body.position.y = p.lift;
        a.body.rotation.set(SPECIES[a.kind].swims && !still ? Math.sin(t * 1.3 + i) * .06 : p.roll, 0, p.pitch);
        if (!a.duck) {
          const { neck: [x, y], dip: [angle, drop] } = a.rest;
          for (let n = 0; n < a.legs.length; n++) {
            const leg = a.legs[n]; leg.rotation.z = p.legs[n].angle; leg.scale.y = p.legs[n].length;
          }
          a.neck.rotation.set(0, p.look, -p.graze * angle + p.up * .14 + (still ? 0 : Math.sin(t * 5 + i) * .05 * p.graze));
          a.neck.position.set(x, y - p.graze * drop + p.up * .2, 0);
        }
        a.root.updateMatrixWorld(true);
      }
      for (const batch of sets) {
        writeBatch(batch);
        batch.im.visible = batch.im.count > 0;
      }
    },
  };
}
