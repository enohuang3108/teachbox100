import { Group, InstancedMesh, MeshBasicMaterial } from "three";
import { expect, it } from "vitest";
import { createAnimals } from "@/components/noise/animals";
import { BEASTS, SPECIES, createMeadow, type Kind } from "./meadow";

it.each(Object.keys(SPECIES) as Kind[])("%s 包含每隻腳不超過四千個三角形", (kind) => {
  const root = new Group();
  createAnimals({ C: { mat: () => new MeshBasicMaterial() } }, root, [{ ...BEASTS[0], kind }]);
  let triangles = 0;
  root.traverse((o) => {
    if (!(o instanceof InstancedMesh)) return;
    const { index, attributes } = o.geometry;
    triangles += (index ?? attributes.position).count * o.count / 3;
  });
  expect(triangles).toBeGreaterThan(0);
  expect(triangles).toBeLessThanOrEqual(4000);
});

it("只畫已經出場的批次，同種共用，清場後不再繪製", () => {
  const root = new Group();
  const animals = createAnimals({ C: { mat: () => new MeshBasicMaterial() } }, root);
  const meadow = createMeadow({ still: true, dice: () => 0 });
  const batches = () => {
    animals.draw(meadow.poses(), 0, true);
    const list: number[] = [];
    root.traverse((o) => {
      if (o instanceof InstancedMesh && o.visible) list.push(o.count);
    });
    return list;
  };
  expect(batches()).toHaveLength(11);
  const play = { count: 0, alert: false, scares: 0, demo: false };
  meadow.change(play);
  expect(batches()).toHaveLength(0);
  meadow.change({ ...play, count: 12 });
  const full = batches();
  expect(full.filter((n) => n === 2).length).toBeGreaterThan(4);
  expect(full.length).toBeLessThan(20);
  meadow.change({ ...play, scares: 1 });
  expect(batches()).toHaveLength(0);
});
