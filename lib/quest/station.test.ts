import { Vector2 } from "three";
import { expect, it } from "vitest";
import { platform } from "@/components/quest/route";
import { sleeperWidth, stationRock, stationTrack, trailHalfWidth } from "./station";

const track = stationTrack();
const rail = Array.from({ length: 401 }, (_, i) => track.getPoint(i / 400));
const clearance = (point: Vector2) => Math.min(...rail.map((p) => p.distanceTo(point))) - sleeperWidth / 2;

it("車站步道連同起點彎道和枕木之間留有草地", () => {
  const [start, corner] = platform.map(([x, z]) => new Vector2(x, z));
  for (let i = 0; i <= 80; i++) {
    expect(clearance(start.clone().lerp(corner, i / 80))).toBeGreaterThan(trailHalfWidth);
  }
});

it("車站旁的石頭不會伸到枕木或鐵軌上", () => {
  // 首頁的岩石半徑 0.8，最長的一軸放大 1.3 倍。
  expect(clearance(new Vector2(stationRock.x, stationRock.z))).toBeGreaterThan(stationRock.size * 0.8 * 1.3);
});
