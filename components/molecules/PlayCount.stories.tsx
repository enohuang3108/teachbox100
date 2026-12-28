import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { PlayCount } from "./PlayCount";

const meta = { title: "Molecules/PlayCount", component: PlayCount } satisfies Meta<typeof PlayCount>;
export default meta;
type Story = StoryObj<typeof meta>;

export const 一般: Story = { args: { n: 120 } };
export const 上萬: Story = { args: { n: 12_345 } };
