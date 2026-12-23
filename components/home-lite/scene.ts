// 首頁場景檔（scripts/launcher/export-home.mjs）：讀法在 lib/gl/scene-file.ts（邊收邊畫），這裡只有首頁自己的欄位：
// 開場構圖、捲動時間軸、鐵軌曲線表、人與羊、兩站的玩具、目錄方塊。
import type { V3 } from "@/lib/gl/math";
import type { Geo } from "@/lib/gl/renderer";
import { streamScene as stream, type Built, type SceneFile } from "@/lib/gl/scene-file";
import { createFolk, type FolkFile } from "./folk";
import type { ToysFile } from "./toys";
import type { FlockFile } from "./flock";
import type { ThemeTable } from "./palette";

export type { Built };
export interface Pose { f: V3; az: number; el: number; d: number; ox: number; oy: number }
/** scene.js 的捲動時間軸：火車里程、每一層停好的構圖 */
export interface Track {
  MILES: { open: number; stops: [number, number][] };
  holdAt: number[]; HX: number[]; HY: number[]; HZ: number[]; HW: number[];
  VIEW: number[]; VOLLEY: number[]; slopes: [number, number][]; length: number;
}
// items 裡會動的物件，role：car 火車；laid 鋪軌的一節；block 擋路的樹石；flag 車站旗子；glint 瀑布的反光；sway 佈景裡左右擺的；其餘是兩站的玩具
export interface HomeFile extends SceneFile {
  open?: { wide: Pose; narrow: Pose };
  track?: Track;
  consts?: { RAIL_TOP: number; TRAIN: number; GAP: number; CELL: number; from: number };
  /** 六套配色的顏色表（palette.ts），在第一個檔 */
  themes?: ThemeTable;
  /** 人、羊、鴨子（folk.ts） */
  folk?: FolkFile;
  /** 大富翁站與扭蛋站（toys.ts） */
  toys?: ToysFile;
  /** 目錄方塊、背景飄的方塊、點擊範圍（flock.ts） */
  flock?: FlockFile;
  /** 鐵軌曲線取樣（land 的座標）：每 step 一筆 x、y、z、turn、pitch */
  line?: { step: number; n: number; at: number; end: number };
}

/** 首頁的讀檔：共用的邊收邊畫，加上鐵軌曲線表（第一個檔最後）與人羊（items 之後） */
export function streamScene(
  body: ReadableStream<Uint8Array>,
  size: number,
  { onHeader, onItem, onLine, onFolk, onDone }: { onHeader: (file: HomeFile) => void; onItem: (item: Built) => void; onLine?: (line: Float32Array) => void; onFolk?: (folk: ReturnType<typeof createFolk>) => void; onDone?: (geo: (g: Geo) => Geo) => void },
) {
  let lineDone = false, folkDone = false;
  return stream<HomeFile>(body, size, {
    onHeader, onItem, onDone,
    onChunk(file, { filled, bodyAt, itemsDone, f32, decode }) {
      if (file.line && !lineDone && bodyAt + file.line.end <= filled) { lineDone = true; onLine?.(f32(file.line.at, file.line.n * 5)); }
      if (file.folk && !folkDone && itemsDone && bodyAt + file.folk.end <= filled) { folkDone = true; onFolk?.(createFolk(file.folk, file.mats, decode, f32)); }
    },
  });
}
