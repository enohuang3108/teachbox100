import { ArcCurve, CurvePath, LineCurve, Vector2 } from "three";

// 車站區域的平面座標都是 [x, z]。起點到第一個轉角也是第一人稱鏡頭的路線。
export const platform = [[-14.6, 14.4], [-14.6, 11]];
export const trailHalfWidth = 0.91;
export const sleeperWidth = 1.73;
export const stationRock = { x: -18.7, z: 11, size: 0.46 };
export const trackX = -16.9;
export const trackZ = 17.2;

export function stationTrack() {
  const track = new CurvePath<Vector2>();
  const radius = 3.4;
  const x = trackX + radius, z = trackZ - radius;
  track.add(new LineCurve(new Vector2(trackX, 7), new Vector2(trackX, z)));
  track.add(new ArcCurve(x, z, radius, Math.PI, Math.PI / 2, true));
  track.add(new LineCurve(new Vector2(x, trackZ), new Vector2(-8, trackZ)));
  return track;
}
