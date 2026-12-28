import { Button } from "@/components/atoms/shadcn/button";
import { DEFAULT_QUESTIONS } from "@/lib/questions/default-questions";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { BankViewer } from "./BankViewer";

const meta = {
  title: "Organisms/BankViewer",
  component: BankViewer,
  args: { title: "三年級自然・太陽", description: "阿明老師，三年級・自然", questions: DEFAULT_QUESTIONS.slice(0, 3), total: 12, actions: <Button className="rounded-full">加入我的題庫</Button>, onClose: () => {} },
} satisfies Meta<typeof BankViewer>;
export default meta;
type Story = StoryObj<typeof meta>;

export const 預覽: Story = {};
export const 停止更新: Story = { args: { notice: "已停止更新，這是最後一版。", total: 3 } };
