import { describe, expect, it } from "vitest";
import { aiQuestionPrompt, parseQuestions, rowsFromFile, type RawRow } from "./excel";

const choiceRow: RawRow = {
  題型: "選擇",
  題目: "台灣最高的山是？",
  選項A: "玉山",
  選項B: "雪山",
  選項C: "合歡山",
  選項D: "阿里山",
  正確答案: "A",
  解析: "玉山3952公尺",
};

describe("parseQuestions", () => {
  it("解析選擇題，正確答案字母轉為選項文字", () => {
    const r = parseQuestions([choiceRow]);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.questions[0]).toMatchObject({
        type: "choice",
        text: "台灣最高的山是？",
        options: ["玉山", "雪山", "合歡山", "阿里山"],
        answer: "玉山",
      });
    }
  });

  it("是非題", () => {
    const r = parseQuestions([
      { 題型: "是非", 題目: "台北是首都", 正確答案: "是" },
    ]);
    expect(r.ok).toBe(true);
    if (r.ok)
      expect(r.questions[0]).toMatchObject({ type: "boolean", answer: "是" });
  });

  it("簡答題", () => {
    const r = parseQuestions([
      { 題型: "簡答", 題目: "最長河川？", 正確答案: "濁水溪" },
    ]);
    expect(r.ok).toBe(true);
    if (r.ok)
      expect(r.questions[0]).toMatchObject({ type: "short", answer: "濁水溪" });
  });

  it("題型非法 → 回報錯誤列號", () => {
    const r = parseQuestions([{ 題型: "配對", 題目: "x", 正確答案: "y" }]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors[0].row).toBe(2); // 第1列表頭，資料從第2列起
      expect(r.errors[0].message).toContain("題型");
    }
  });

  it("選擇題答案對應的選項不存在 → 錯誤", () => {
    const r = parseQuestions([{ ...choiceRow, 正確答案: "D", 選項D: "" }]);
    expect(r.ok).toBe(false);
  });

  it("缺少題目 → 錯誤", () => {
    const r = parseQuestions([{ 題型: "是非", 題目: "", 正確答案: "是" }]);
    expect(r.ok).toBe(false);
  });

  it("收集所有錯誤列，不是只回第一個", () => {
    const r = parseQuestions([
      { 題型: "配對", 題目: "x", 正確答案: "y" },
      { 題型: "是非", 題目: "", 正確答案: "是" },
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.length).toBe(2);
  });

  it("空陣列 → 錯誤（題庫不可為空）", () => {
    const r = parseQuestions([]);
    expect(r.ok).toBe(false);
  });

  it("選擇題答案直接給選項文字也可", () => {
    const r = parseQuestions([{ ...choiceRow, 正確答案: "合歡山" }]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.questions[0].answer).toBe("合歡山");
  });

  it("選擇題答案文字不在選項中 → 錯誤", () => {
    const r = parseQuestions([{ ...choiceRow, 正確答案: "聖母峰" }]);
    expect(r.ok).toBe(false);
  });

  it("中間有選項留空：答案的字母照原本的格子算；指到空格 → 錯誤", () => {
    const r = parseQuestions([{ ...choiceRow, 選項B: "", 正確答案: "C" }]);
    expect(r.ok && r.questions[0]).toMatchObject({ options: ["玉山", "合歡山", "阿里山"], answer: "合歡山" });
    expect(parseQuestions([{ ...choiceRow, 選項B: "", 正確答案: "B" }]).ok).toBe(false);
  });

  it("儲存格照 Excel 顯示的樣子收：50%、10:30、TRUE", async () => {
    const XLSX = await import("xlsx");
    const sheet = XLSX.utils.json_to_sheet([{ ...choiceRow, 選項A: 0.5, 選項B: 10.5 / 24, 正確答案: "A" }, { 題型: "是非", 題目: "水會結冰", 正確答案: true }]);
    sheet.C2.z = "0%";
    sheet.D2.z = "h:mm";
    const wb = XLSX.utils.book_new(sheet);
    const r = parseQuestions(await rowsFromFile(new File([XLSX.write(wb, { type: "array", bookType: "xlsx" })], "a.xlsx")));
    expect(r.ok && r.questions[0].options?.slice(0, 2)).toEqual(["50%", "10:30"]);
    expect(r.ok && r.questions[1].answer).toBe("是");
  });

  it("選擇題不足兩個選項 → 錯誤", () => {
    const r = parseQuestions([
      { 題型: "選擇", 題目: "x", 選項A: "甲", 正確答案: "A" },
    ]);
    expect(r.ok).toBe(false);
  });

  it("是非題答案為否（接受別名）", () => {
    const r = parseQuestions([
      { 題型: "是非", 題目: "地球是平的", 正確答案: "錯" },
    ]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.questions[0].answer).toBe("否");
  });

  it("是非題答案非法 → 錯誤", () => {
    const r = parseQuestions([{ 題型: "是非", 題目: "x", 正確答案: "也許" }]);
    expect(r.ok).toBe(false);
  });

  it("難度留空 → 普通", () => {
    const r = parseQuestions([{ 題型: "簡答", 題目: "x", 正確答案: "y" }]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.questions[0].difficulty).toBe("normal");
  });

  it("難度中文對應", () => {
    const r = parseQuestions([
      { 題型: "簡答", 題目: "x", 正確答案: "y", 難度: "困難" },
    ]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.questions[0].difficulty).toBe("hard");
  });

  it("難度非法 → 錯誤", () => {
    const r = parseQuestions([
      { 題型: "簡答", 題目: "x", 正確答案: "y", 難度: "地獄" },
    ]);
    expect(r.ok).toBe(false);
  });

  it("缺少正確答案 → 錯誤", () => {
    const r = parseQuestions([{ 題型: "簡答", 題目: "x", 正確答案: "" }]);
    expect(r.ok).toBe(false);
  });
});

describe("AI 提示詞", () => {
  it("預設請 AI 出四種題型", () => {
    const p = aiQuestionPrompt();
    expect(p).toContain("「選擇」「是非」「填空」「簡答」");
    expect(p).toContain("簡答題：選項欄位留空");
    expect(p).toContain("7. 難度");
  });

  it("關掉簡答時整份提示詞不出現簡答，編號也接得起來", () => {
    const p = aiQuestionPrompt({ allowShort: false });
    expect(p).not.toContain("簡答");
    expect(p).toContain("「選擇」「是非」「填空」其中之一");
    expect(p).toContain("5. 解析");
    expect(p).toContain("6. 難度");
  });
});
