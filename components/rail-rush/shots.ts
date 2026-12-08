import * as THREE from "three";

/** 鏡頭姿勢：看哪裡、從哪個角度、在那個距離看得到多高、多長的鏡頭。用這組數字內插，才能一路從廣角推回遊戲的平行視角 */
export type Pose = { look: THREE.Vector3; azimuth: number; elevation: number; height: number; fov: number };

const RAD = Math.PI / 180;
export const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
export const smooth = (n: number) => {
  const k = clamp01(n);
  return k * k * k * (k * (k * 6 - 15) + 10);
};
export const easeOut = (n: number) => 1 - (1 - clamp01(n)) ** 3;
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** 鏡頭放在 eye 看向 look；畫面偏直時放寬視角，主角才不會被左右切掉 */
export function pose(eye: THREE.Vector3, look: THREE.Vector3, fov: number, aspect: number): Pose {
  const d = eye.clone().sub(look);
  const distance = d.length();
  const half = Math.tan((fov * RAD) / 2) * Math.max(1, 1.3 / aspect);
  return {
    look: look.clone(),
    azimuth: Math.atan2(d.x, d.z),
    elevation: Math.asin(d.y / distance),
    height: 2 * distance * half,
    fov: (2 * Math.atan(half)) / RAD,
  };
}

export function blend(a: Pose, b: Pose, k: number): Pose {
  const turn = Math.atan2(Math.sin(b.azimuth - a.azimuth), Math.cos(b.azimuth - a.azimuth));
  return {
    look: a.look.clone().lerp(b.look, k),
    azimuth: a.azimuth + turn * k,
    elevation: mix(a.elevation, b.elevation, k),
    height: a.height * (b.height / a.height) ** k,
    fov: a.fov * (b.fov / a.fov) ** k,
  };
}

export const distanceOf = (p: Pose) => p.height / 2 / Math.tan((p.fov * RAD) / 2);
export function eyeOf(p: Pose) {
  const distance = distanceOf(p);
  const flat = Math.cos(p.elevation) * distance;
  return new THREE.Vector3(
    p.look.x + flat * Math.sin(p.azimuth),
    p.look.y + Math.sin(p.elevation) * distance,
    p.look.z + flat * Math.cos(p.azimuth),
  );
}

export function aim(camera: THREE.PerspectiveCamera, fog: THREE.Fog, p: Pose, aspect: number) {
  const distance = distanceOf(p);
  camera.position.copy(eyeOf(p));
  camera.lookAt(p.look);
  camera.fov = p.fov;
  camera.aspect = aspect;
  camera.near = Math.max(0.1, distance - 60);
  camera.far = distance + 120;
  camera.updateProjectionMatrix();
  // 遠處化進天空，看不到地圖盡頭的空地；拉回遊戲視角時地面都在 near 以內，不受影響
  fog.near = distance + 14;
  fog.far = distance + 44;
}
