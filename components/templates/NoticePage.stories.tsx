import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { NoticePage } from "./NoticePage";

const meta = { title: "Molecules/NoticePage", component: NoticePage, parameters: { layout: "fullscreen" } } satisfies Meta<typeof NoticePage>;
export default meta;

export const NotFound: StoryObj<typeof meta> = {
  args: { image: "/images/covers/cutout/not-found.webp", title: "找不到這一頁", children: "網址可能打錯了，或是連結已經被移除。" },
};
