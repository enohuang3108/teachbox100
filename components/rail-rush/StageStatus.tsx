import { Axe, Pickaxe } from "lucide-react";
import { railsLeft, shortOf, type Game } from "@/lib/rail-rush/game";
import { cn } from "@/lib/utils";

export const CHIP = "rounded-full border-2 border-ink bg-card px-4 py-1 font-display text-body-lg font-extrabold text-ink";

/** 手上的材料；不夠鋪一段就變色。簡單模式不用材料 */
export function Materials({ game }: { game: Game }) {
  const material = (name: string, count: number, out: boolean) => (
    <p className={cn(CHIP, out && "bg-warning-soft text-warning-ink")}>
      {name} × {count}
    </p>
  );
  return (
    <>
      {game.level !== "easy" && material("木材", game.wood, shortOf(game) === "noWood")}
      {game.level === "team" && material("石頭", game.stone, game.stone === 0)}
    </>
  );
}

/** 場景上緣的狀態標籤：材料、還差幾格、幾秒後出發。單人在大螢幕，多人在平板 */
export function StageStatus({ game, countdown, hold }: { game: Game; countdown: number; hold: number }) {
  const short = shortOf(game);
  const left = railsLeft(game);
  return (
    <>
      <Materials game={game} />
      <p className={CHIP}>{game.connected ? "軌道接好了！" : left === null ? "被圍住了，到不了車站" : `還要鋪 ${left} 格`}</p>
      {countdown === 0 && hold > 0 && game.status === "playing" && <p className={CHIP}>火車 {hold} 秒後出發</p>}
      {short && game.status === "playing" && !game.connected && (
        <p className={cn(CHIP, "inline-flex items-center gap-1")}>
          {short === "noWood" ? <Axe aria-hidden className="size-5" /> : <Pickaxe aria-hidden className="size-5" />}
          {short === "noWood" ? "先砍樹" : "先挖石頭"}
        </p>
      )}
    </>
  );
}
