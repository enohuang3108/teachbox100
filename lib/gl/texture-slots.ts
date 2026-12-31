// texture-feed.ts 在 worker 這一側：照名字收主執行緒畫好的圖，材質的 map 指著 slotOf(名字)。
import type { Renderer, TextureSlot } from "./renderer";
import type { TextureMessage } from "./texture-feed";

/** 圖還沒到之前先貼這個：預設全透明；不透明的東西給底色，或整張先畫好的圖 */
type Filler = ImageData | OffscreenCanvas;

export function createTextureSlots() {
  const slots = new Map<string, TextureSlot>(), waiting = new Map<TextureSlot, TexImageSource | null>(), arrived = new Set<string>();
  return {
    slotOf(name: string, filler: Filler = new ImageData(1, 1)): TextureSlot {
      let slot = slots.get(name);
      if (!slot) { slots.set(name, (slot = { slot: true })); waiting.set(slot, filler); }
      return slot;
    },
    /** 主執行緒的圖到了沒 */
    has: (name: string) => arrived.has(name),
    take({ name, image }: TextureMessage) {
      if (!image) { const slot = slots.get(name); if (slot) waiting.set(slot, null); slots.delete(name); arrived.delete(name); return; }
      const slot = this.slotOf(name), old = waiting.get(slot);
      if (old && "close" in old) (old as ImageBitmap).close();
      waiting.set(slot, image); arrived.add(name);
    },
    /** 有圖還沒上傳：這一格要畫 */
    get pending() { return waiting.size > 0; },
    /** 畫之前呼叫：把到了的圖上傳 */
    flush(r: Renderer) {
      for (const [slot, image] of waiting) {
        if (!image) { r.freeTexture(slot); continue; }
        r.setTexture(slot, image, 8);
        if ("close" in image) (image as ImageBitmap).close();
      }
      waiting.clear();
    },
  };
}
export type TextureSlots = ReturnType<typeof createTextureSlots>;
