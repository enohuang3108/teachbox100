// SheetJS 壓縮後 155 KB：只有匯入檔案、下載範本時才載，出題遊戲一開頁不用等它
const loadXlsx = () => import("xlsx");
import { ANSWER_LENGTH_LIMIT } from "./answer-length";
import { BLANK, blankError, withBlanks } from "./blank";
import { hasOptions, type Difficulty, type Question, type QuestionType } from "./types";

export interface RawRow {
  題型?: string;
  題目?: string;
  選項A?: string;
  選項B?: string;
  選項C?: string;
  選項D?: string;
  正確答案?: string;
  解析?: string;
  難度?: string;
}

export interface ParseError {
  row: number;
  message: string;
}
export type ParseResult =
  { ok: true; questions: Question[] } | { ok: false; errors: ParseError[] };

const TYPE_MAP: Record<string, QuestionType> = {
  選擇: "choice",
  是非: "boolean",
  填空: "blank",
  簡答: "short",
};

const LETTER_TO_INDEX: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };

const DIFFICULTY_MAP: Record<string, Difficulty> = {
  簡單: "easy",
  普通: "normal",
  困難: "hard",
};

function str(v: unknown): string {
  return (v ?? "").toString().trim();
}

export function parseQuestions(rows: RawRow[]): ParseResult {
  if (rows.length === 0) {
    return {
      ok: false,
      errors: [{ row: 1, message: "題庫不可為空，請至少提供一題" }],
    };
  }
  const errors: ParseError[] = [];
  const questions: Question[] = [];

  rows.forEach((raw, i) => {
    const rowNum = i + 2; // 表頭佔第 1 列
    const typeText = str(raw.題型);
    const text = str(raw.題目);
    const answerRaw = str(raw.正確答案);
    const explanation = str(raw.解析) || undefined;
    const difficultyText = str(raw.難度);
    // 難度留空 = 普通，維持舊題庫可用
    const difficulty = difficultyText
      ? DIFFICULTY_MAP[difficultyText]
      : "normal";
    if (!difficulty) {
      errors.push({
        row: rowNum,
        message: `難度「${difficultyText}」不合法，須為 困難／普通／簡單，或留空`,
      });
      return;
    }

    const type = TYPE_MAP[typeText];
    if (!type) {
      errors.push({
        row: rowNum,
        message: `題型「${typeText}」不合法，須為 選擇／是非／填空／簡答`,
      });
      return;
    }
    if (!text) {
      errors.push({ row: rowNum, message: "題目不可為空" });
      return;
    }
    if (!answerRaw) {
      errors.push({ row: rowNum, message: "正確答案不可為空" });
      return;
    }

    if (hasOptions(type)) {
      // 答案的字母指的是原本那四格，中間留空也不能往前移
      const cells = [raw.選項A, raw.選項B, raw.選項C, raw.選項D].map(str);
      const options = cells.filter((o) => o !== "");
      if (options.length < 2) {
        errors.push({ row: rowNum, message: `${typeText}題至少需要兩個選項` });
        return;
      }
      const mismatch = type === "blank" ? blankError(text, options) : null;
      if (mismatch) {
        errors.push({ row: rowNum, message: mismatch });
        return;
      }
      let answer: string;
      const letterIdx = LETTER_TO_INDEX[answerRaw.toUpperCase()];
      if (letterIdx !== undefined) {
        if (!cells[letterIdx]) {
          errors.push({
            row: rowNum,
            message: `正確答案「${answerRaw}」對應的選項不存在`,
          });
          return;
        }
        answer = cells[letterIdx];
      } else if (options.includes(answerRaw)) {
        answer = answerRaw;
      } else {
        errors.push({
          row: rowNum,
          message: `正確答案「${answerRaw}」不在選項中`,
        });
        return;
      }
      questions.push({
        id: `q${i}`,
        type,
        text: type === "blank" ? withBlanks(text) : text,
        options,
        answer,
        explanation,
        difficulty,
      });
      return;
    }

    if (type === "boolean") {
      const yes = ["是", "對", "true", "○"];
      const no = ["否", "錯", "false", "✗", "x"];
      const said = answerRaw.toLowerCase();
      let answer: string;
      if (yes.includes(said)) answer = "是";
      else if (no.includes(said)) answer = "否";
      else {
        errors.push({
          row: rowNum,
          message: `是非題答案「${answerRaw}」須為 是／否`,
        });
        return;
      }
      questions.push({
        id: `q${i}`,
        type,
        text,
        answer,
        explanation,
        difficulty,
      });
      return;
    }

    // short
    questions.push({
      id: `q${i}`,
      type,
      text,
      answer: answerRaw,
      explanation,
      difficulty,
    });
  });

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, questions };
}

// === 瀏覽器端：檔案 → rows ===
export async function rowsFromFile(file: File): Promise<RawRow[]> {
  const [buf, XLSX] = await Promise.all([file.arrayBuffer(), loadXlsx()]);
  const wb = XLSX.read(buf, { type: "array" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  // raw: false 拿畫面上顯示的字：50% 不變成 0.5，10:30 不變成 0.4375
  return XLSX.utils.sheet_to_json<RawRow>(sheet, { defval: "", raw: false });
}

// === 給 AI 產生題庫用的提示詞 ===
// 與上方欄位格式同一處維護，避免規格漂移。
/**
 * 給 AI 產生題庫用的提示詞。`allowShort` 關掉時不請 AI 出簡答題 ——
 * 搶答要當場判對錯，收不了簡答。
 */
export function aiQuestionPrompt({ allowShort = true } = {}): string {
  const types = `「選擇」「是非」「填空」${allowShort ? "「簡答」" : ""}`;
  return `你是一位出題助手。請依照以下規格，幫我產生一份可直接匯入的 Excel (.xlsx) 題庫檔案。

【欄位格式】第一列為下列標題，順序固定：
題型｜題目｜選項A｜選項B｜選項C｜選項D｜正確答案｜解析｜難度

【填寫規則】
1. 題型：限填${types}其中之一。
2. 選擇題：選項A～D至少填兩個；正確答案填對應字母（A／B／C／D）或選項文字。
3. 是非題：選項欄位留空；正確答案填「是」或「否」。
4. 填空題：題目裡要填的地方寫「${BLANK}」（兩個全形底線），一題只放一個空格；選項A～D至少填兩個，都是可以填進空格的字詞，只有一個填進去是對的；正確答案填對應字母或選項文字。
${allowShort ? "5. 簡答題：選項欄位留空；正確答案直接填答案文字。\n" : ""}\
${allowShort ? "6" : "5"}. 解析：可留空，建議簡短說明。
${allowShort ? "7" : "6"}. 難度：限填「困難」「普通」「簡單」其中之一；留空視為普通。

【答案長度】每個選項與答案最多 ${ANSWER_LENGTH_LIMIT} 個字（含標點；英文字母與數字兩個算一個字）；選擇題與填空題的所有選項都須遵守，請使用簡潔詞語，詳細說明放在解析。

【範例】
選擇｜台灣最高的山是？｜玉山｜雪山｜合歡山｜阿里山｜A｜玉山海拔3952公尺｜簡單
是非｜台北是台灣的首都｜｜｜｜｜是｜｜普通
填空｜祝大家${BLANK}年快樂！｜新｜心｜欣｜辛｜A｜｜簡單
${allowShort ? "簡答｜台灣最長的河川是？｜｜｜｜｜濁水溪｜｜困難\n" : "選擇｜一年有幾個月？｜10｜11｜12｜13｜C｜｜困難\n"}\

【我的需求】
請依上述格式，產生〈在此補上：年級／科目／主題／題數，例如「國小三年級數學乘法，共20題，以選擇題為主」〉，最後輸出成可下載的 .xlsx 檔案。
檔名請取為這份題庫的名稱，例如「國小三年級數學乘法.xlsx」，匯入後會用檔名辨認題庫。`;
}

export const AI_QUESTION_PROMPT = aiQuestionPrompt();

// === 下載範本 ===
export async function buildTemplateBlob({ allowShort = true } = {}): Promise<Blob> {
  const XLSX = await loadXlsx();
  const data = [
    {
      題型: "選擇",
      題目: "台灣最高的山是？",
      選項A: "玉山",
      選項B: "雪山",
      選項C: "合歡山",
      選項D: "阿里山",
      正確答案: "A",
      解析: "玉山海拔3952公尺",
      難度: "簡單",
    },
    {
      題型: "是非",
      題目: "台北是台灣的首都",
      選項A: "",
      選項B: "",
      選項C: "",
      選項D: "",
      正確答案: "是",
      解析: "",
      難度: "普通",
    },
    {
      題型: "填空",
      題目: `祝大家${BLANK}年快樂！`,
      選項A: "新",
      選項B: "心",
      選項C: "欣",
      選項D: "辛",
      正確答案: "A",
      解析: "",
      難度: "簡單",
    },
    allowShort
      ? {
          題型: "簡答",
          題目: "台灣最長的河川是？",
          選項A: "",
          選項B: "",
          選項C: "",
          選項D: "",
          正確答案: "濁水溪",
          解析: "",
          難度: "困難",
        }
      : {
          題型: "選擇",
          題目: "一年有幾個月？",
          選項A: "10",
          選項B: "11",
          選項C: "12",
          選項D: "13",
          正確答案: "C",
          解析: "",
          難度: "困難",
        },
  ];
  const ws = XLSX.utils.json_to_sheet(data, {
    header: [
      "題型",
      "題目",
      "選項A",
      "選項B",
      "選項C",
      "選項D",
      "正確答案",
      "解析",
      "難度",
    ],
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "題庫");
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
  return new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
