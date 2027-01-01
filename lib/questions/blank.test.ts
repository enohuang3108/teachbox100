import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { QuestionText } from "@/components/atoms/QuestionText";
import { isBank } from "@/lib/library/items";
import { playableOf } from "@/lib/territory/rules";
import { rowErrors, toBank, toRows } from "./bank-draft";
import { blankError, filledText, withBlanks } from "./blank";
import { aiQuestionPrompt, buildTemplateBlob, parseQuestions, rowsFromFile, type RawRow } from "./excel";
import { questionFrom, questionRow } from "./share";
import type { Question } from "./types";

const row: RawRow = { 題型: "填空", 題目: "（　）年快樂", 選項A: "新", 選項B: "心", 選項C: "欣", 選項D: "辛", 正確答案: "A" };
const question: Question = { id: "q0", type: "blank", text: "＿＿年快樂", options: ["新", "心", "欣", "辛"], answer: "新", difficulty: "normal" };

describe("填空題", () => {
  it.each(["__年快樂", "＿年快樂", "＿＿＿年快樂", "( )年快樂", "（）年快樂", "（　）年快樂", "○年快樂", "□年快樂"])("「%s」認得出空格", (text) => {
    expect(withBlanks(text)).toBe("＿＿年快樂");
  });

  it("英文字母 O 不當空格；有底線時題目裡的圖形照留", () => {
    expect(withBlanks("O年快樂")).toBe("O年快樂");
    expect(withBlanks("○是＿＿形")).toBe("○是＿＿形");
  });

  it("匯入成填空題，空格統一寫法；選擇題裡的括號不動", () => {
    expect(parseQuestions([row])).toMatchObject({ ok: true, questions: [question] });
    expect(parseQuestions([{ ...row, 題型: "選擇" }])).toMatchObject({ ok: true, questions: [{ type: "choice", text: "（　）年快樂" }] });
  });

  it("沒有空格、選項不夠、段數對不上都指出那一列", () => {
    const message = (change: RawRow) => {
      const r = parseQuestions([{ ...row, ...change }]);
      return r.ok ? null : r.errors[0].message;
    };
    expect(message({ 題目: "O年快樂" })).toContain("要有空格");
    expect(message({ 選項B: "", 選項C: "", 選項D: "" })).toBe("填空題至少需要兩個選項");
    expect(message({ 題目: "＿＿年＿＿樂" })).toContain("2 個空格");
  });

  it("多個空格時選項用頓號分段，填成整句", () => {
    expect(blankError("＿＿年＿＿樂", ["新、快", "心、塊"])).toBeNull();
    expect(filledText({ text: "＿＿年＿＿樂", answer: "新、快" })).toBe("新年快樂");
  });

  it("編輯器存回一樣的題目，改了空格寫法也統一", () => {
    const [draft] = toRows([question], []);
    expect(toBank([draft]).questions).toEqual([question]);
    expect(toBank([{ ...draft, text: "( )年快樂" }]).questions).toEqual([question]);
    expect(rowErrors([draft, { ...draft, text: "新年快樂" }])).toEqual([null, expect.stringContaining("要有空格")]);
  });

  it("分享連結、雲端存檔、只收能判對錯的遊戲都收得下", () => {
    expect(questionFrom(questionRow(question), 0)).toEqual(question);
    const bank = (q: Question) => ({ id: "b", title: "t", updatedAt: 1, off: [], questions: [q] });
    expect(isBank(bank(question))).toBe(true);
    expect(isBank(bank({ ...question, answer: "不在選項" }))).toBe(false);
    expect(playableOf([question])).toEqual([question]);
  });

  it("畫面上空格是方框，公布答案才填進去", () => {
    const html = (answer?: string) => renderToStaticMarkup(createElement(QuestionText, { type: "blank", text: question.text, answer }));
    expect(html()).toContain('data-blank="empty"');
    expect(html()).not.toContain("新");
    expect(html("新")).toMatch(/data-blank="filled"[^>]*>新</);
  });

  it.each([true, false])("AI 提示詞的範例與下載範本都匯得進來（allowShort: %s）", async (allowShort) => {
    const keys = ["題型", "題目", "選項A", "選項B", "選項C", "選項D", "正確答案", "解析", "難度"];
    const examples = aiQuestionPrompt({ allowShort }).split("【範例】\n")[1].split("\n\n")[0].split("\n");
    const rows = examples.map((line) => Object.fromEntries(line.split("｜").map((v, i) => [keys[i], v])) as RawRow);
    const file = (await buildTemplateBlob({ allowShort })) as File;
    for (const parsed of [parseQuestions(rows), parseQuestions(await rowsFromFile(file))]) {
      expect(parsed.ok && parsed.questions.find((q) => q.type === "blank")).toMatchObject({ text: "祝大家＿＿年快樂！", answer: "新" });
    }
  });
});
