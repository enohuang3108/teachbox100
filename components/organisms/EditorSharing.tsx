"use client";

import { AccessMenu, UPDATE } from "@/components/my/AccessMenu";
import { AskPublic, BANK_LEVELS, FEW, LOCKED } from "@/components/my/BankAccess";
import { linkedLessons, updateBank } from "@/lib/lessons/publish";
import { levelOf, MIN_SHARED, type Level } from "@/lib/library/bank-code";
import { changeSharing, sharingProblem } from "@/lib/library/follow";
import { useSyncState } from "@/lib/library/state";
import { stored } from "@/lib/library/sync";
import type { BankDraft, SavedBank } from "@/lib/questions/library";
import { useState } from "react";
import { toast } from "sonner";

/** 提醒裡寫的：這份題庫是公開的，還有 2 堂分享中的課程在用 */
function whereSeen(level: Level | null, lessons: number) {
  const parts = [level && (level === "public" ? "這份題庫是公開的" : "拿到連結的人正在用這份題庫"), lessons > 0 && `${level ? "還有" : "有"} ${lessons} 堂分享中的課程${level ? "在用" : "在用這份題庫"}`].filter(Boolean);
  return parts.length ? `${parts.join("，")}。先不要的話，之後到「我的教材」按「${UPDATE[level === "public" ? "public" : "link"]}」。` : null;
}

/** 編輯視窗裡這一份給誰用。按儲存才生效，取消就跟沒動過一樣；沒登入的沒有代碼，不顯示 */
export function useEditorSharing(initial: BankDraft, draft: Pick<SavedBank, "title" | "questions" | "off">) {
  const { user, sharing } = useSyncState();
  const share = user && initial.id ? sharing.banks[initial.id] : undefined;
  const [picked, setPicked] = useState<Level | null>(null);
  const [asking, setAsking] = useState(false);
  const now = levelOf(share);
  const level = picked ?? now;
  const few = draft.questions.length - draft.off.length < MIN_SHARED;
  const closing = now !== "private" && level === "private";
  const locked = LOCKED[share?.reason ?? ""];

  return {
    /** 這次要收回：改的內容先不給別人看，收回沒成功也不會放出去 */
    closing,
    /** 別人在哪裡看得到這一份，存下去也還是；沒有人在用是 null */
    where: whereSeen(now !== "private" && level !== "private" ? level : null, linkedLessons(initial.id).length),
    /** 存好之後：update 是要給別人看新的；換了給誰用才告訴伺服器。打開之前先等這次改的存進去，不然會先給別人改之前的樣子 */
    async apply(id: string, update: boolean) {
      if (!user) return;
      const change = async () => {
        try {
          if (level !== "private" && !(await stored(id))) throw new Error("not stored");
          await changeSharing({ bankId: id, level });
          return true;
        } catch (error) {
          toast.error(sharingProblem(error));
          return false;
        }
      };
      // 收回要先成功才更新別的：順序反過來，收回失敗時新內容已經給別人看了
      if (closing && !(await change())) return;
      if (update) await updateBank(id);
      if (level !== now && !closing) await change();
      else if (!update) void stored(id); // 清單上馬上看得到更新的按鈕
    },
    control: user && (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {locked ? <span className="text-warning-ink">{locked}</span> : <>
          {level === "public" && few && <span className="text-warning-ink">不到 {MIN_SHARED} 題，儲存後會停止公開</span>}
          <AccessMenu name="給誰用" level={level} levels={BANK_LEVELS} why={few ? FEW : {}} onPick={(next) => (next === "public" ? setAsking(true) : setPicked(next))} className="ring-ink/15 ring-1" />
        </>}
      </div>
    ),
    confirm: asking && (
      <AskPublic
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setPicked("public");
          setAsking(false);
        }}
      />
    ),
  };
}
