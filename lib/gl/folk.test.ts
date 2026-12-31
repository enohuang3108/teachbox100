import { readFileSync, readdirSync } from "node:fs";
import { Group, MeshBasicMaterial, Vector3 } from "three";
import { expect, it } from "vitest";
import { folk } from "@/components/home/islands/folk";

const kinds = ["sheep", "duck", "rabbit", "pig", "fox", "cow", "deer", "bear", "otter", "frog", "squirrel", "pony", "egret"] as const;
const make = () => folk({ C: { mat: () => new MeshBasicMaterial() } }, new Group());
const far = new Vector3(100, 0, 0);

it("共用人物與動物不依賴噪音計", () => {
  const base = "components/home/islands";
  const files = readdirSync(base + "/animals", { recursive: true, encoding: "utf8" }).filter((f) => /\.[jt]s$/.test(f));
  for (const file of ["folk.js", ...files.map((f) => "animals/" + f)]) {
    expect(readFileSync(base + "/" + file, "utf8"), file).not.toMatch(/["'][^"']*\/noise(?:-lite)?\//);
  }
});

it.each(kinds)("folk 能擺 %s、散步、抬頭和跳躍，矩陣都有效", (kind) => {
  const F = make();
  const a = F.animal(kind, [2, 0, 0], 0, { size: 0.8, to: new Vector3(12, 0, 0) });
  const world = F.build();
  expect(world.sets.length).toBeGreaterThan(0);
  const start = a.root.position.clone();
  world.tick(1.4, 0.3, far);
  expect(a.root.position.distanceTo(start)).toBeGreaterThan(0);
  world.cheer();
  world.tick(2.4, 0.1, new Vector3(4, 0, 2));
  expect(a.body.position.y).toBeGreaterThan(0);
  if (kind !== "duck") expect(a.neck.rotation.y).not.toBe(0);
  for (const { im } of world.sets) {
    expect(im.geometry.attributes.position.count).toBeGreaterThan(0);
    expect(im.instanceMatrix.array.every(Number.isFinite)).toBe(true);
  }
});

it.each(["sheep", "duck"] as const)("新入口的 %s 與原有入口相同", (kind) => {
  const render = (legacy: boolean) => {
    const F = make(), at = [2, 0, 4];
    if (!legacy) F.animal(kind, at, 0.4, { size: 1.3 });
    else if (kind === "sheep") F.sheep(at, 0.4, { size: 1.3 });
    else F.duck(at, 0.4, 1.3);
    const world = F.build();
    world.tick(1, 0.2, far);
    return world.sets.map(({ im }) => [im.geometry.attributes.position.array, im.geometry.attributes.color.array, im.instanceMatrix.array, im.instanceColor!.array]);
  };
  expect(render(false)).toEqual(render(true));
});

it("混合人物、舊入口與共用動物時，模型到齊才顯示該動物的腳", () => {
  const F = make();
  F.person([0, 0, 0]);
  F.sheep([1, 0, 0]);
  F.animal("sheep", [2, 0, 0]);
  F.animal("fox", [3, 0, 0]);
  F.animal("rabbit", [4, 0, 0]);
  const world = F.build();
  const ready = new Set<string>();
  const counts = () => {
    world.tick(1, 0.2, far);
    return world.sets.map(({ im }) => {
      const batch = im as typeof im & { prepare?: (has: (kind: string) => boolean) => boolean };
      batch.prepare?.((kind) => ready.has(kind));
      return im.count;
    });
  };
  const before = counts();
  expect(before).toContain(6);
  expect(before.filter((n) => n === 0)).toHaveLength(5);
  ready.add("rabbit");
  const rabbit = counts();
  expect(rabbit).toContain(4);
  expect(rabbit.filter((n) => n === 0)).toHaveLength(2);
  ready.add("fox");
  ready.add("sheep");
  const all = counts();
  expect(all).toContain(8);
  expect(all).toContain(10);
  expect(all.every((n) => n > 0)).toBe(true);
  expect(counts()).toEqual(all);
});
