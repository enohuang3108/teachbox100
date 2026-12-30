import { CHARACTERS } from "@/lib/monopoly/characters";
import { BONUS_DEFAULT, BONUS_KEYS, DEFAULT_SETTINGS, PLAYER_COLORS, type GameState } from "@/lib/monopoly/types";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useMemo, useState } from "react";
import { Settlement } from "./Settlement";

const NAMES = ["小明", "小華", "阿美", "大雄", "靜香", "胖虎", "小夫", "志明", "春嬌", "阿德", "佳佳", "宇軒", "品妍", "冠宇", "子晴", "柏翰", "語彤", "承恩", "詠晴", "睿哲"];

/** 一局玩完的樣子。固定種子：同樣人數每次都一樣，才能反覆看同一段動畫 */
function finished(count: number, bonuses: boolean): GameState {
  let seed = count * 7 + 1;
  const int = (n: number) => Math.floor(((seed = (seed * 9301 + 49297) % 233280) / 233280) * n);
  const players = Array.from({ length: count }, (_, i) => {
    const ownedTiles = Array.from({ length: int(4) }, (_, k) => 1 + ((i * 3 + k * 7) % 30));
    return {
      id: `p${i}`,
      name: NAMES[i],
      color: PLAYER_COLORS[(i * 3) % PLAYER_COLORS.length],
      character: CHARACTERS[i % CHARACTERS.length].id,
      difficulty: "normal" as const,
      money: 3000 + int(10) * 1000 + int(4) * 250,
      position: 0,
      ownedTiles,
      houses: Object.fromEntries(ownedTiles.slice(0, 2).map((t) => [t, int(3)])),
      skipTurns: 0,
      bankrupt: false,
    };
  });
  return {
    phase: "gameover",
    timeUp: bonuses,
    settings: { ...DEFAULT_SETTINGS, playerCount: count, bonuses: bonuses ? Object.fromEntries(BONUS_KEYS.map((k) => [k, BONUS_DEFAULT[k]])) : undefined },
    questions: [],
    players,
    currentPlayerIndex: 0,
    lastRoll: null,
    pendingAction: null,
    startedAt: 0,
    lapsByPlayer: {},
    stats: Object.fromEntries(players.map((p) => [p.id, { correct: int(8), jail: int(3), chance: int(4), fate: int(4) }])),
  };
}

/** 按「回到設定，再玩一局」就從頭播 */
function Preview({ 人數, 加分 }: { 人數: number; 加分: boolean }) {
  const [run, setRun] = useState(0);
  const game = useMemo(() => finished(人數, 加分), [人數, 加分]);
  return (
    <div className="flex min-h-[calc(100svh-3rem)] justify-center">
      <Settlement key={`${人數}-${加分}-${run}`} game={game} onRestart={() => setRun((n) => n + 1)} />
    </div>
  );
}

const meta = {
  title: "大富翁/結算",
  component: Preview,
  parameters: { layout: "fullscreen" },
  argTypes: { 人數: { control: { type: "range", min: 2, max: 20 } } },
  args: { 人數: 6, 加分: true },
} satisfies Meta<typeof Preview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const 六人: Story = {};
export const 兩人: Story = { args: { 人數: 2 } };
export const 二十人: Story = { args: { 人數: 20 } };
export const 沒有加分: Story = { args: { 加分: false } };
