"use client";

import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { useSync } from "@/lib/library/state";
import { useEffect } from "react";
import { toast } from "sonner";

const engine = () => import("@/lib/library/sync");

/** 剛登入與登出時問的話。全站只放這一份：同時開兩個 modal 會互相擋住 */
export function AccountDialogs() {
  const { asking, leaving } = useSync();
  // 從 Google 回來的那一頁不一定用得到題庫，在這裡接
  useEffect(() => {
    if (location.search.includes("signed-in")) void engine().then((m) => m.watch());
  }, []);
  const what = asking && [asking.lessons && `${asking.lessons} 堂課`, asking.banks && `${asking.banks} 份題庫`, asking.rosters && `${asking.rosters} 班名單`].filter(Boolean).join("、");
  const join = (add: boolean) => void engine().then((m) => m.join(add));
  const close = () => useSync.setState({ leaving: null });
  const leave = async () => {
    const deleting = leaving?.act === "delete";
    close();
    try {
      const m = await engine();
      await (deleting ? m.deleteAccount() : m.signOut());
    } catch {
      toast.error(deleting ? "帳號沒有刪除，請檢查網路再試一次" : "還沒登出，請檢查網路再試一次");
    }
  };

  return (
    <>
      <ConfirmDialog
        open={asking !== null}
        title="把這台的教材加進帳號嗎？"
        description={`這台裝置原本有 ${what ?? ""}。如果是別的老師留下的，選「不要加」：登出後會放回原本的樣子。`}
        cancel="不要加"
        confirm="加進我的帳號"
        onCancel={() => join(false)}
        onConfirm={() => join(true)}
      />
      <ConfirmDialog
        open={leaving !== null}
        title={leaving?.act === "delete" ? "要刪除帳號嗎？" : "要登出嗎？"}
        description={
          leaving?.act === "delete"
            ? "帳號裡的課程、題庫和名單會全部刪除，救不回來。已經發出去的分享連結不受影響。"
            : `${leaving?.left ? `有 ${leaving.left} 個改動還沒同步，登出就沒了。` : "教材都存在帳號裡，下次登入就回來。"}這台裝置上的教材，和各個遊戲裡填過的內容會清掉。`
        }
        cancel="取消"
        confirm={leaving?.act === "delete" ? "刪除帳號" : "登出"}
        onCancel={close}
        onConfirm={() => void leave()}
      />
    </>
  );
}
