import { useState } from "react";
import { aiQuestionPrompt, buildTemplateBlob, parseQuestions, rowsFromFile } from "@/lib/questions/excel";
import { linkedLessons, updateBank } from "@/lib/lessons/publish";
import { useSyncState } from "@/lib/library/state";
import { FULL, NO_SPACE } from "@/lib/library/full";
import { bankOverLimit, freeBankTitle, useQuestionLibrary, type BankDraft } from "@/lib/questions/library";
import type { Question } from "@/lib/questions/types";
import { track } from "@/lib/track";
import { toast } from "sonner";

/** 存好回傳 id；超過份數上限、這台放不下就說明、不存，回 null */
export function saveBank(draft: BankDraft) {
  if (bankOverLimit(useQuestionLibrary.getState().banks, draft)) {
    toast.error(FULL);
    return null;
  }
  try {
    const id = useQuestionLibrary.getState().saveBank(draft);
    track("save-bank", { questions: draft.questions.length });
    return id;
  } catch {
    toast.error(NO_SPACE, { duration: 8_000 });
    return null;
  }
}

/** 編輯視窗按儲存：新增的跟舊的同名就加號碼並說一聲。匯入 Excel 同名才是更新那一份 */
export function saveEdited(draft: BankDraft) {
  const title = draft.id ? draft.title : freeBankTitle(draft.title, useQuestionLibrary.getState().banks);
  const id = saveBank({ ...draft, title });
  if (id && title !== draft.title) toast(`已經有同名的題庫，這份存成「${title}」`);
  return id;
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
      const title = file.name.replace(/\.xlsx?$/i, "") || "自訂題庫";
      const old = useQuestionLibrary.getState().banks.find((b) => !b.from && b.title === title);
      // 別人正在用的先不換：老師看過再按更新
      const seen = !!old && (!!useSyncState.getState().sharing.banks[old.id]?.open || linkedLessons(old.id).length > 0);
      const id = saveBank({ title, questions: result.questions, off: [], ...(seen && { behind: true as const }) });
      if (id && seen) toast(`「${title}」更新了，別人看到的還是舊的`, { duration: 10_000, action: { label: "更新", onClick: () => void updateBank(id) } });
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
