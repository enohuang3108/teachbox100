"use client";

import { useSyncState } from "@/lib/library/state";
import { useSyncExternalStore } from "react";
import { toast } from "sonner";

/** 救不回來的動作，只放在隱私權說明的「刪除」那一段，不放頭像選單：跟登出排在一起會按錯。確認視窗在 AccountDialogs */
export function DeleteAccount() {
  const user = useSyncState((s) => s.user);
  // 登入狀態存在瀏覽器，server 畫的時候還不知道
  const ready = useSyncExternalStore(() => () => {}, () => true, () => false);
  if (!ready || !user) return null;
  return (
    <button
      type="button"
      onClick={() =>
        void import("@/lib/library/sync")
          .then((m) => m.askLeave("delete"))
          .catch(() => toast.error("現在連不上，請稍後再試"))
      }
      className="text-body text-danger-ink focus-visible:ring-ring mt-4 min-h-11 cursor-pointer rounded font-bold underline decoration-1 underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-2"
    >
      刪除帳號 {user.email}
    </button>
  );
}
