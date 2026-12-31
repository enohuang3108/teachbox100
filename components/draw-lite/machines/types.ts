// worker 裡每一台機器的介面。worker.ts 只管鏡頭、點擊與順序；機器自己認領場景檔的節點、收自己的訊息、演自己的動作。
import type { Focus, Frame, ShotKey } from "@/components/draw/layout";
import type { V3 } from "@/lib/gl/math";
import type { SceneFile } from "@/lib/gl/scene-file";
import type { StageNode } from "@/lib/gl/stage";
import type { TextureSlots } from "@/lib/gl/texture-slots";
import type { runStage } from "@/lib/gl/stage";

export interface DrawFile extends SceneFile {
  /** 各台 exports() 的 mats：名字 → 第幾個材質 */
  named: Record<string, number>;
  /** 各台 exports() 的 extra */
  extra: {
    gacha: { GR: number; CY: number; r: number; PW: number; PH: number; end: V3; colors: V3[] };
    /** 四套票色（照材質名字的開頭）與票的燈，都是線性、乘好強度；keyDir 是鏡頭的座標 */
    ichiban: { tints: Record<string, V3>[]; lights: { sky: V3; ground: V3; key: V3; keyDir: V3 } };
  };
}

/** 這一格的鏡頭。world 是鏡頭的世界矩陣（燈、拿在鏡頭前的東西照它轉），far 是離焦點多遠 */
export interface CameraView { position: V3; world: Float32Array; far: number }

/** 機器拿得到的共用東西 */
export interface Host {
  /** 舞台；機器先建好才有舞台，所以用到的當下才拿 */
  stage(): ReturnType<typeof runStage<DrawFile>>;
  /** 主執行緒畫好的字：材質的 map 指著 textures.slotOf(名字)，名字與畫法在 words/ */
  textures: TextureSlots;
  /** 減少動態：直接擺結果 */
  still(): boolean;
  /** 上一格的鏡頭（扭蛋的紙籤要轉向它） */
  camera(): CameraView;
  frame(): Frame;
  /** 這次開頁的亂數種子（扭蛋的球），跟 three.js 版同一個 */
  seed(): number;
  /** 送訊息回主執行緒（DrawLiteScene.tsx 的 onMessage 收） */
  post(message: { type: string; [k: string]: unknown }): void;
  /** 下一格一定要畫 */
  redraw(): void;
}

export interface Tick { now: number; /** 秒，最多 0.033 */ dt: number; shot: ShotKey }

export interface Machine {
  /** 場景檔裡屬於這一台的節點（three.js 版各檔 exports() 的 role）。回傳 "hidden" 是不放上舞台（只當範本） */
  roles?: Record<string, (item: StageNode, file: DrawFile) => "hidden" | void>;
  /** 主執行緒送來的訊息，照 type 分給認得的那一台；場景到齊才會呼叫，還沒到齊時同一個 type 只留最後一個 */
  on?: Record<string, (data: never) => void>;
  /** 每一格都叫（場景到齊之後）。回傳有沒有東西動了：有才會畫、影子才會重算 */
  step?(tick: Tick): boolean;
  /** 鏡頭定好之後才擺的（拿到鏡頭前的籤）。回傳還有沒有在動 */
  follow?(tick: Tick, view: CameraView): boolean;
  /** 自己決定鏡頭要框哪裡（ladder:play）；null 是照 layout.ts 的 SHOTS */
  focus?(): Focus | null;
  /** 這條視線點到第幾張籤；滑鼠移到的那張由 lift 浮起來 */
  pick?(from: V3, dir: V3): number | null;
  lift?(index: number | null): void;
  /** 疊在畫面上的把手（世界座標）：左下與右上、彈珠入口與一顆彈珠寬的另一點。null 是現在沒有 */
  handle?(): { lever: [V3, V3]; mouth: [V3, V3] } | null;
}
export type MakeMachine = (host: Host) => Machine;
