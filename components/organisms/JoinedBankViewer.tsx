"use client";

import { Button } from "@/components/atoms/shadcn/button";
import { BankViewer } from "@/components/organisms/BankViewer";
import { saveBank } from "@/components/organisms/useBankTools";
import { copyTitle, fingerprint, useQuestionLibrary, type SavedBank } from "@/lib/questions/library";
import { toast } from "sonner";

const PRESS = "transition-transform duration-press ease-out active:scale-[0.97]";

/** 另存成自己的：之後可以改，也不再跟著作者更新 */
export function saveAsOwn(bank: SavedBank) {
  const own = useQuestionLibrary.getState().banks.filter((b) => !b.from);
  const title = own.some((b) => b.title === bank.title) ? copyTitle(bank.title, own) : bank.title;
  const id = saveBank({ title, questions: bank.questions, off: [], grade: bank.grade, subject: bank.subject, copied: fingerprint(bank.questions) });
  if (id) toast(`已另存成你的題庫「${title}」`);
  return id;
}

/** 看一份用代碼加入的題庫。open 時才掛載 */
export function JoinedBankViewer({ bank, onSavedAsOwn, onRemove, onClose }: { bank: SavedBank; onSavedAsOwn?: (id: string) => void; onRemove: () => void; onClose: () => void }) {
  return (
    <BankViewer
      title={bank.title}
      description={`${bank.from?.author}的題庫，共 ${bank.questions.length} 題。${bank.from?.closed ? "" : "作者改了會跟著更新。"}`}
      notice={bank.from?.closed ? "已停止更新，這是最後一版。" : undefined}
      questions={bank.questions}
      onClose={onClose}
      actions={
        <>
          <Button variant="ghost" className={`text-danger-ink mr-auto rounded-full ${PRESS}`} onClick={onRemove}>
            從清單移除
          </Button>
          <Button
            className={`rounded-full px-6 font-bold ${PRESS}`}
            onClick={() => {
              const id = saveAsOwn(bank);
              if (!id) return;
              onSavedAsOwn?.(id);
              onClose();
            }}
          >
            另存成我的題庫
          </Button>
        </>
      }
    />
  );
}
