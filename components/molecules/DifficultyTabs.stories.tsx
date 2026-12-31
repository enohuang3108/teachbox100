import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import type { Difficulty } from "@/lib/questions/types";
import { DifficultyTabs } from "./DifficultyTabs";

const meta = { title: "Molecules/DifficultyTabs", component: DifficultyTabs } satisfies Meta<typeof DifficultyTabs>;
export default meta;

export const Default: StoryObj = {
  render: function Render() {
    const [value, setValue] = useState<Difficulty>("normal");
    return <DifficultyTabs label="第 1 題難度" value={value} onChange={setValue} />;
  },
};
