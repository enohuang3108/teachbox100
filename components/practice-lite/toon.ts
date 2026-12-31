// worker 裡的 components/cannon/toon.js：材質直接就是自己引擎的 ToonMat，shader 在 lib/gl/shaders.ts
import * as PARTS from "@/components/cannon/toon-parts";
import type { V3 } from "@/lib/gl/math";
import type { ToonMat } from "@/lib/gl/renderer";
import { Color, DoubleSide, Vector3, type Material } from "@/lib/gl/three-lite";

export interface ToonOptions { top?: string; right?: string; brick?: boolean; ao?: number; crack?: number; noShade?: boolean; tint?: number; pane?: V3; depth?: number; vertex?: boolean; checker?: { color: string; size: number } }
const HOLE = new Color("#4a3028").toArray() as V3;
let count = 0;

class Toon implements ToonMat, Material {
  readonly k = "toon"; readonly isShaderMaterial = true; readonly uuid = `t${++count}`; readonly transparent = false;
  top: V3; left: V3; right: V3; brick: number; ao: number; aoBase: number; crack: number; shade: number; tint: number; pane: V3; hole = HOLE; depth: number;
  checker?: [number, number, number, number]; double = false;
  constructor(hex: string, o: ToonOptions) {
    const base = new Color(hex), rgb = (c: Color) => c.toArray() as V3;
    this.left = rgb(base);
    this.top = rgb(o.top ? new Color(o.top) : base.clone().offsetHSL(0, -0.03, 0.09));
    this.right = rgb(o.right ? new Color(o.right) : base.clone().offsetHSL(0, 0.02, -0.11));
    this.brick = o.brick ? 1 : 0; this.ao = o.ao ? 1 : 0; this.aoBase = o.ao || 0; this.crack = o.crack || 0; this.shade = o.noShade ? 0 : 1; this.tint = o.tint ? 1 : 0;
    this.pane = o.pane ?? [0, 0, 0]; this.depth = o.depth || 0;
    if (o.checker) this.checker = [...rgb(new Color(o.checker.color)), o.checker.size];
  }
  get side() { return this.double ? DoubleSide : 0; } set side(v: number) { this.double = v === DoubleSide; }
  dispose() {}
}
export const createToon = () => ({ mat: (hex: string, o: ToonOptions = {}) => new Toon(hex, o), ...PARTS, sideRight: { value: new Vector3(1, 0, 0) } });
