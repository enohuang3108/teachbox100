import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { TeamMessage, TeamQuestion, TeamQuestionCard, TeamReady } from "./TeamQuestionCard";

/** 兩隊搶答的題目框（城堡戰、打怪闖關）。選項放開才算作答，按著滑出去就取消。 */
const meta = {
  title: "Organisms/TeamQuestionCard",
  component: TeamQuestionCard,
  args: { side: "red", name: "紅隊", className: "min-h-80" },
  decorators: [
    (Story) => (
      <div className="@container w-full max-w-3xl bg-paper p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TeamQuestionCard>;

export default meta;
type Story = StoryObj<typeof meta>;

const question = {
  side: "red" as const,
  name: "紅隊",
  question: { id: "q1", text: "植物行光合作用會放出氧氣？", answer: "是", explanation: "光合作用吸收二氧化碳，放出氧氣。" },
  options: ["是", "否"],
  onAnswer: () => {},
};

export const 作答中: Story = {
  args: { children: <TeamQuestion {...question} disabled={false} feedback={null} message="" /> },
};

export const 答錯: Story = {
  args: {
    children: <TeamQuestion {...question} disabled feedback={{ correct: false, choice: "否" }} message="砲台卡住了，3 秒後換題" />,
  },
};

const blank = { ...question, question: { id: "q2", type: "blank", text: "祝大家＿＿年快樂！", answer: "新" }, options: ["新", "心", "欣", "辛"] };

export const 填空題: Story = {
  args: { children: <TeamQuestion {...blank} disabled={false} feedback={null} message="" /> },
};

export const 填空題答完: Story = {
  args: { children: <TeamQuestion {...blank} disabled feedback={{ correct: false, choice: "心" }} message="砲台卡住了，3 秒後換題" /> },
};

export const 等準備: Story = {
  args: { side: "blue", name: "藍隊", children: <TeamReady name="藍隊" ready={false} onReady={() => {}} /> },
};

export const 題目答完: Story = {
  args: { children: <TeamMessage title="題目已答完" body="等待另一隊完成題庫。" /> },
};
