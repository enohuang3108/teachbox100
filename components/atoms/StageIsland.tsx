import { ISLAND_SIZES, islandStill } from "@/components/home/stage";
import { cn } from "@/lib/utils";
import Image from "next/image";

/** 設定頁的空地：扣掉頂列、設定卡與左下標題 */
const FREE = "inset-0 md:top-20 md:right-[calc(var(--setup-w)+0.75rem)] md:bottom-44";

/**
 * 單元頁的 3D 還沒好之前，舞台上先放首頁那座島：從首頁點進來時它會從原本的位置飛過來。
 * 放在場景前面的同一層；後面的兄弟裡出現 data-drawn 就淡掉（globals.css 的 .stage-island）。
 */
export function StageIsland({ island, background, frame = FREE }: { island: string; background?: string; frame?: string }) {
  return (
    <div aria-hidden className="stage-island pointer-events-none absolute inset-0" style={{ background }}>
      <div className={cn("absolute grid place-items-center [container-type:size]", frame)}>
        <Image
          src={islandStill(island)}
          alt=""
          width={1000}
          height={1000}
          sizes={ISLAND_SIZES} // 跟首頁同一個尺寸，才會用到已經載好的那張
          loading="eager"
          decoding="sync"
          className="size-[min(100cqw,100cqh)] max-w-none"
        />
      </div>
    </div>
  );
}

/** 引擎建好後呼叫：等真的畫出第一格，才讓畫布淡入、島淡出。畫不出 3D 也要呼叫，島才會讓開 */
export async function revealStage(canvas: HTMLCanvasElement) {
  await new Promise((drawn) => requestAnimationFrame(() => requestAnimationFrame(drawn)));
  // 島還在飛就等它落地，不然會疊在已經好了的 3D 上
  const flying = document
    .getAnimations()
    .filter((a) => (a.effect as KeyframeEffect | null)?.pseudoElement?.startsWith("::view-transition"));
  await Promise.allSettled(flying.map((a) => a.finished));
  canvas.dataset.drawn = "";
}
