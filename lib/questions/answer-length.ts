import { hasOptions, type Question } from "./types";

/** 出題提示與載入提醒共用；超長答案仍可使用。英文、數字與半形符號兩個算一個字：畫出來只有中文字的一半寬 */
export const ANSWER_LENGTH_LIMIT = 10;
export const answerLength = (text: string) => Array.from(text).reduce((n, c) => n + (c >= " " && c <= "~" ? 0.5 : 1), 0);

export function answerLengthWarnings(questions: Question[]) {
  return questions.flatMap((question, index) => {
    const answers = hasOptions(question.type)
      ? (question.options ?? []).map((text, i) => ({ label: `選項${"ABCD"[i]}`, text }))
      : [{ label: "答案", text: question.answer }];
    return answers.flatMap(({ label, text }) => {
      const length = Math.ceil(answerLength(text));
      return length > ANSWER_LENGTH_LIMIT
        ? [{ questionNumber: index + 1, label, text, length }]
        : [];
    });
  });
}
