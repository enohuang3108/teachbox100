import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";

import { TooltipProvider } from "@/components/atoms/shadcn/tooltip";
import { SoundPanel } from "./SoundPanel";

/** 遊玩頁右邊那排的聲音鈕。背景音樂與音效各自靜音、各自調音量。 */
const meta = {
  title: "Molecules/聲音設定",
  decorators: [
    (Story) => (
      <TooltipProvider delayDuration={350} skipDelayDuration={600}>
        <div className="flex justify-end">
          <Story />
        </div>
      </TooltipProvider>
    ),
  ],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const 音樂與音效: Story = {
  render: () => {
    const [sound, setSound] = useState(true);
    return <SoundPanel unit="territory" sound={sound} onSound={setSound} />;
  },
};

/** 認識新臺幣沒有音效，只調背景音樂。 */
export const 只有背景音樂: Story = { render: () => <SoundPanel unit="coin-introduction" /> };
