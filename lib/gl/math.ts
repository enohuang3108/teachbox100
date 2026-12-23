// 自己的 3D 引擎用的最少量矩陣運算：4×4 矩陣、行優先（跟 WebGL、three.js 一樣），只寫城堡戰用得到的。

export type M4 = Float32Array;
export type V3 = [number, number, number];

export const identity = (out: M4 = new Float32Array(16)) => {
  out.fill(0);
  out[0] = out[5] = out[10] = out[15] = 1;
  return out;
};

/** out = a × b */
export function multiply(out: M4, a: ArrayLike<number>, b: ArrayLike<number>) {
  const r = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let row = 0; row < 4; row++)
      r[c * 4 + row] = a[row] * b[c * 4] + a[4 + row] * b[c * 4 + 1] + a[8 + row] * b[c * 4 + 2] + a[12 + row] * b[c * 4 + 3];
  out.set(r);
  return out;
}

export function invert(out: M4, m: ArrayLike<number>) {
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = Array.from(m);
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det; out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det; out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det; out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det; out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det; out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det; out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det; out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det; out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return out;
}

/** 物件看向 target 的世界矩陣；相機的 -z 朝向 target（three.js 的 Object3D.lookAt 對相機的做法） */
export function lookAt(out: M4, eye: V3, target: V3, up: V3 = [0, 1, 0]) {
  let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
  let l = Math.hypot(zx, zy, zz) || 1;
  zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz);
  if (l < 1e-8) { zz += 1e-4; xx = up[1] * zz - up[2] * zy; xy = up[2] * zx - up[0] * zz; xz = up[0] * zy - up[1] * zx; l = Math.hypot(xx, xy, xz); }
  xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  out.set([xx, xy, xz, 0, yx, yy, yz, 0, zx, zy, zz, 0, eye[0], eye[1], eye[2], 1]);
  return out;
}

/** three.js 的 makePerspective（WebGL 座標，z 映到 -1..1） */
export function frustum(out: M4, left: number, right: number, top: number, bottom: number, near: number, far: number) {
  const x = (2 * near) / (right - left), y = (2 * near) / (top - bottom);
  const a = (right + left) / (right - left), b = (top + bottom) / (top - bottom);
  const c = -(far + near) / (far - near), d = (-2 * far * near) / (far - near);
  out.set([x, 0, 0, 0, 0, y, 0, 0, a, b, c, -1, 0, 0, d, 0]);
  return out;
}

/** three.js 的 PerspectiveCamera.updateProjectionMatrix，含 setViewOffset（鏡頭只框扣掉四邊後的那一塊） */
export function perspective(
  out: M4,
  { fov, aspect, near, far, view }: { fov: number; aspect: number; near: number; far: number; view?: { fullWidth: number; fullHeight: number; offsetX: number; offsetY: number; width: number; height: number } },
) {
  let top = near * Math.tan((Math.PI / 180) * 0.5 * fov), height = 2 * top, width = aspect * height, left = -0.5 * width;
  if (view) {
    left += (view.offsetX * width) / view.fullWidth;
    top -= (view.offsetY * height) / view.fullHeight;
    width *= view.width / view.fullWidth;
    height *= view.height / view.fullHeight;
  }
  return frustum(out, left, left + width, top, top - height, near, far);
}

/** three.js 的 makeOrthographic */
export function ortho(out: M4, left: number, right: number, top: number, bottom: number, near: number, far: number) {
  const w = 1 / (right - left), h = 1 / (top - bottom), p = 1 / (far - near);
  out.set([2 * w, 0, 0, 0, 0, 2 * h, 0, 0, 0, 0, -2 * p, 0, -(right + left) * w, -(top + bottom) * h, -(far + near) * p, 1]);
  return out;
}

export function transform(m: ArrayLike<number>, [x, y, z]: V3, w = 1): V3 {
  const iw = w ? 1 / (m[3] * x + m[7] * y + m[11] * z + m[15]) : 1;
  return [(m[0] * x + m[4] * y + m[8] * z + m[12] * w) * iw, (m[1] * x + m[5] * y + m[9] * z + m[13] * w) * iw, (m[2] * x + m[6] * y + m[10] * z + m[14] * w) * iw];
}

/** 幾個世界座標的點投影到畫面（CSS 像素，左上角原點），回傳外接框 [x0, y0, x1, y1]：畫面上的透明按鈕蓋到 3D 物件上用 */
export function screenRect(viewProj: ArrayLike<number>, points: V3[], width: number, height: number): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of points) {
    const [nx, ny] = transform(viewProj, p);
    const x = ((nx + 1) * width) / 2, y = ((1 - ny) * height) / 2;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  return [x0, y0, x1, y1];
}
