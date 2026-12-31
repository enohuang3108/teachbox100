// worker 裡的 components/practice/picture.js：錢的照片用的材質
import { pictureMat } from "@/components/coin-intro-lite/materials";
import type { V3 } from "@/lib/gl/math";
import { Color, type Material, type Texture } from "@/lib/gl/three-lite";

let count = 0;
export class Picture implements Material {
  readonly isShaderMaterial = true; readonly uuid = `p${++count}`; readonly transparent = false; side = 0;
  /** 場景程式換圖就改 uMap.value（照片到了）；引擎這一側看它換材質的貼圖 */
  readonly uniforms: { uMap: { value: Texture } };
  readonly mat;
  constructor(map: Texture, plain: V3, shadow: V3) { this.uniforms = { uMap: { value: map } }; this.mat = pictureMat(map.slot, plain, shadow); }
  dispose() {}
}
/** plain：圖還沒到時的顏色 */
export const pictures = (shade: V3) => (map: Texture, plain = "#ffffff") => new Picture(map, new Color(plain).toArray() as V3, shade);
