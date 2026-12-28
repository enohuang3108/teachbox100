import { useState } from "react";
import { aiQuestionPrompt, buildTemplateBlob, parseQuestions, rowsFromFile } from "@/lib/questions/excel";
import { bankOverLimit, MAX_BANKS, useQuestionLibrary, type BankDraft } from "@/lib/questions/library";
import type { Question } from "@/lib/questions/types";
import { track } from "@/lib/track";
import { toast } from "sonner";

/** 在瀏覽器出題時先放範本的兩題，老師看得出格式再改 */
export const templateQuestions = (): Question[] => [
  { id: crypto.randomUUID(), type: "choice", text: "台灣最高的山是？", options: ["玉山", "雪山", "合歡山", "阿里山"], answer: "玉山", difficulty: "easy" },
  { id: crypto.randomUUID(), type: "boolean", text: "台北是台灣的首都", answer: "是", difficulty: "normal" },
];

const FULL = `題庫最多 ${MAX_BANKS} 份，先刪掉用不到的再新增`;

/** 已經滿了就說明並回 true：打開編輯器之前先問，老師才不會寫完一整份才發現存不進去 */
export function bankFull() {
  const full = useQuestionLibrary.getState().banks.length >= MAX_BANKS;
  if (full) toast.error(FULL);
  return full;
}

/** 存好回傳 id；超過份數上限就說明、不存，回 null */
export function saveBank(draft: BankDraft) {
  if (bankOverLimit(useQuestionLibrary.getState().banks, draft)) {
    toast.error(FULL);
    return null;
  }
  track("save-bank", { questions: draft.questions.length });
  return useQuestionLibrary.getState().saveBank(draft);
}

/** 匯入 Excel 與下載範本：遊戲的題庫步驟和「我的教材」共用 */
export function useBankTools({ allowShort, templateName, onImported }: {
  allowShort: boolean;
  /** 下載範本的檔名，例如「領地戰題庫範本.xlsx」 */
  templateName: string;
  onImported?: (id: string, questions: Question[]) => void;
}) {
  const [errors, setErrors] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  async function importFile(file: File | undefined) {
    if (!file) return;
    setErrors([]);
    try {
      const result = parseQuestions(await rowsFromFile(file));
      if (!result.ok) {
        setErrors(result.errors.map((er) => `第 ${er.row} 列：${er.message}`));
        return;
      }
      // 檔名就是題庫名稱；同名再匯入一次是更新那份
      const id = saveBank({ title: file.name.replace(/\.xlsx?$/i, "") || "自訂題庫", questions: result.questions, off: [] });
      if (id) onImported?.(id, result.questions);
    } catch {
      setErrors(["檔案讀取失敗，請確認為 .xlsx 格式"]);
    }
  }

  async function downloadTemplate() {
    // 先複製：剪貼簿要在點擊的當下寫，等 SheetJS 下載完才寫可能被瀏覽器擋
    navigator.clipboard
      .writeText(aiQuestionPrompt({ allowShort }))
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {});
    const url = URL.createObjectURL(await buildTemplateBlob({ allowShort }));
    const a = document.createElement("a");
    a.href = url;
    a.download = templateName;
    a.click();
    URL.revokeObjectURL(url);
  }

  return { errors, importFile, copied, downloadTemplate };
}
