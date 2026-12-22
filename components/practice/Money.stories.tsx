import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useRef, useState } from "react";

import { AVAILABLE_COINS } from "@/lib/constants/game";
import { CoinTray, CoinWallet, Money, type PlacedCoin } from "./Money";

/** 金錢單元題目框裡的錢。大小跟著外層字級（em）走，硬幣照真的比例。場景裡的 3D 錢在 `components/coin/money3d.js`。 */
const meta = {
  title: "Molecules/Money",
  component: Money,
  args: { value: 10 },
} satisfies Meta<typeof Money>;

export default meta;
type Story = StoryObj<typeof meta>;

export const 全部面額: Story = {
  render: () => (
    <div className="flex flex-wrap items-end gap-4 text-xl">
      {AVAILABLE_COINS.map(({ value }) => (
        <Money key={value} value={value} />
      ))}
    </div>
  ),
};

/** 點錢包拿一個放上托盤，點托盤上的錢收回去。托盤是畫不出 3D 時的備援，錢越多縮得越小。 */
export const 錢包與托盤: Story = {
  render: function WalletAndTray() {
    const id = useRef(0);
    const [coins, setCoins] = useState<PlacedCoin[]>([]);
    return (
      <div className="max-w-2xl space-y-4">
        <CoinTray
          coins={coins}
          onRemove={(coin) => setCoins((all) => all.filter((c) => c.id !== coin.id))}
          label="付出來的錢"
          empty="點錢包裡的錢，放到這裡"
          className="h-64"
        />
        <CoinWallet coins={AVAILABLE_COINS} onPick={(coin) => setCoins((all) => [...all, { ...coin, id: id.current++ }])} />
      </div>
    );
  },
};
