// 在同一座舞台上接關節，首頁匯出和各單元才能共用整棵樹。
import * as THREE from "three";
import { made } from "@/lib/gl/made";
import { legLength, proportions } from "./proportions";
import { animalPart, foot } from "./shapes";

export function animal(F, actor, joint, kind, at, turn, { size = 1, to } = {}) {
  const rest = proportions[kind], rig = { kind, rest, startTurn: turn };
  if (kind === "duck") return Object.assign(F.duck(at, turn, size), rig);
  if (kind === "sheep") return Object.assign(F.sheep(at, turn, { size, to }), rig);
  const a = actor(at, rest.scale * size, turn, { ...rig, to });
  a.neck = joint(a.body, ...rest.neck);
  for (let i = 0; i < (rest.z?.length ?? 0) * 2; i++) {
    const end = i >> 1, leg = joint(a.body, end ? -rest.legX : rest.legX, rest.hip, (i % 2 ? 1 : -1) * rest.z[end]);
    leg.scale.x = leg.scale.z = rest.r[end];
    leg.scale.y = legLength(rest);
    a.legs.push(leg);
  }
  return a;
}

export function addBatches(actors, sets, root, flat, color, manual, compact) {
  const batches = new Map(), owners = new Map();
  function part(key, build, actor, o, tint) {
    if (!batches.has(key)) batches.set(key, { build, list: [] });
    batches.get(key).list.push({ o, actor, color: tint });
  }
  for (const a of actors) {
    owners.set(a.root, a);
    const { kind, rest } = a;
    if (!kind || a.sheep || a.duck) continue;
    for (const name of ["body", "head"]) {
      part(kind + name, () => made("beast", [kind, name], () => animalPart(kind, name)), a, name === "body" ? a.body : a.neck, "#ffffff");
    }
    const style = rest.hoof ? "hoof" : "paw";
    for (const leg of a.legs) part(style, () => made("foot", [style], () => foot(style)), a, leg, rest.color);
  }
  for (const { im, list } of sets) {
    for (const n of list) {
      let parent = n.o;
      while (!owners.has(parent)) parent = parent.parent;
      n.actor = owners.get(parent);
    }
    // 一般的羊和人共用腿。整群都是精簡版的羊才換成低面數的蹄。
    if (list[0].actor.legs.includes(list[0].o)) {
      if (!compact || !list.every((n) => n.actor.sheep)) continue;
      im.geometry.dispose();
      im.geometry = made("foot", ["wool"], () => foot("wool"));
      for (const n of list) n.color = "#3f2e28";
    }
    if (list.every((n) => n.actor.kind)) im.packs = [list[0].actor.kind];
  }
  for (const { build, list } of batches.values()) {
    const im = new THREE.InstancedMesh(build(), flat, list.length);
    im.castShadow = true; im.frustumCulled = false; root.add(im);
    im.packs = [...new Set(list.map((n) => n.actor.kind))];
    sets.push({ im, list });
  }
  for (const batch of sets) {
    const { im, list } = batch;
    batch.color = color;
    list.forEach((n, i) => im.setColorAt(i, color.set(n.color)));
    // 自己控制出場順序的場景由外部寫入。一般場景則等每隻的全套零件到齊，避免只露出共用的腳。
    if (!manual && list.some((n) => n.actor.kind)) im.prepare = (ready) => {
      for (const { actor } of list) actor.active = !actor.kind || ready(actor.kind);
      writeBatch(batch);
      if (im.count === list.length) im.prepare = undefined;
      return im.count > 0;
    };
  }
}

// 換位才需重寫毛色。只把看得到的實例排在緩衝區前面。
export function writeBatch({ im, list, color }) {
  let count = 0;
  for (const n of list) if (n.actor.active) {
    im.setMatrixAt(count, n.o.matrixWorld);
    if (n.index !== count) {
      im.setColorAt(count, color.set(n.color));
      im.instanceColor.needsUpdate = true;
    }
    n.index = count++;
  } else n.index = -1;
  im.count = count;
  if (count) im.instanceMatrix.needsUpdate = true;
}
