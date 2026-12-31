import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ReleaseButton } from "./ReleaseButton";

/** 搶答選項的按法：放開才作答，按著滑出去就取消。 */
const meta = {
  title: "Atoms/ReleaseButton",
  component: ReleaseButton,
  args: {
    children: "光合作用",
    onRelease: () => {},
    className:
      "min-h-14 rounded-xl border-2 border-brand-red bg-paper px-6 py-2 font-bold text-ink transition-transform duration-press ease-out",
  },
} satisfies Meta<typeof ReleaseButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const 可作答: Story = {};

export const 停用: Story = { args: { disabled: true } };
