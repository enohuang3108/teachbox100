// worker 裡的 lib/gl/made.js：不做形狀，只記指紋
import { BufferGeometry, type Matrix4 } from ".";
import { seed } from "./hash";

export const made = (name: string, args: unknown[], _build: () => unknown) => { const g = new BufferGeometry(); seed(g, name, args); return g; };
export const joined = (parts: { geometry: BufferGeometry; matrix: Matrix4 }[]) => { const g = new BufferGeometry(); seed(g, "joined", [parts.map((p) => [p.geometry, p.matrix])]); return g; };
