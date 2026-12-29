"use client";

import { Checkbox } from "@/components/atoms/shadcn/checkbox";
import { Input } from "@/components/atoms/shadcn/input";
import { ConfirmDialog } from "@/components/atoms/ConfirmDialog";
import { useSync } from "@/lib/library/state";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const DELETE_WORD = "刪除帳號";
const engine = () => import("@/lib/library/sync");

/** 剛登入與登出時問的話。全站只放這一份：同時開兩個 modal 會互相擋住 */
export function AccountDialogs() {
  const { asking, leaving } = useSync();
  // 從 Google 回來的那一頁不一定用得到題庫，在這裡接
  useEffect(() => {
    if (location.search.includes("signed-in")) void engine().then((m) => m.watch());
  }, []);
  const what = asking && [asking.lessons && `${asking.lessons} 堂課`, asking.banks && `${asking.banks} 份題庫`, asking.rosters && `${asking.rosters} 班名單`].filter(Boolean).join("、");
  const [share, setShare] = useState<boolean | null>(null);
  const sharing = share ?? asking?.byDefault ?? true;
  const join = (add: boolean, byDefault = sharing) => void engine().then((m) => m.join(add, byDefault));
  const deleting = leaving?.act === "delete";
  /** 刪除前要自己打字，手滑連按兩下不會刪掉 */
  const [typed, setTyped] = useState("");
  const close = () => {
    setTyped("");
    useSync.setState({ leaving: null });
  };
  const leave = async () => {
    const user = leaving?.user;
    close();
    try {
      const m = await engine();
      if (!deleting) await m.signOut();
      else if (user) await m.deleteAccount(user.id);
    } catch {
      toast.error(deleting ? "帳號沒有刪除，請檢查網路再試一次" : "還沒登出，請檢查網路再試一次");
    }
  };

  return (
    <>
      <ConfirmDialog
        open={asking !== null}
        title={what ? "把這台的教材加進帳號嗎？" : "讓其他老師也能用你的題庫？"}
        description={
          what
            ? `這台裝置原本有 ${what}。如果是別的老師留下的，選「不要加」，登出後會放回來。`
            : "你的題庫會放進共享題庫，其他老師搜尋得到。每份都能改成只有自己，名單不會公開。"
        }
        extra={
          what && (
            <label className="bg-muted mt-4 flex cursor-pointer items-start gap-3 rounded-xl px-4 py-3">
              <Checkbox checked={sharing} onCheckedChange={(on) => setShare(on === true)} className="mt-1" />
              <span>
                <span className="text-ink block text-base font-bold">題庫也放進共享題庫</span>
                <span className="text-caption text-muted-foreground block">其他老師搜尋得到。每份都能改成只有自己，名單不會公開。</span>
              </span>
            </label>
          )
        }
        cancel={what ? "不要加" : "先不要"}
        confirm={what ? "加進我的帳號" : "放進共享題庫"}
        onCancel={() => (what ? join(false) : join(true, false))}
        onConfirm={() => (what ? join(true) : join(true, true))}
      />
      <ConfirmDialog
        open={leaving !== null}
        title={deleting ? "要刪除帳號嗎？" : "要登出嗎？"}
        description={
          deleting
            ? `${leaving?.user?.email} 裡的課程、題庫和名單會全部刪除，救不回來。共享中的題庫也會收回，已經加入的老師會留著最後一版。課程清單上的分享連結也會失效。`
            : `${leaving?.left ? `有 ${leaving.left} 個改動還沒同步，登出就沒了。` : "教材都存在帳號裡，下次登入就回來。"}這台裝置上的教材，和各個遊戲裡填過的內容會清掉。`
        }
        extra={
          deleting && (
            <label className="mt-4 block">
              <span className="text-ink block text-base font-bold">輸入「{DELETE_WORD}」才能繼續</span>
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className="mt-2 h-11 rounded-xl text-base" />
            </label>
          )
        }
        danger={deleting}
        disabled={deleting && typed.trim() !== DELETE_WORD}
        cancel="取消"
        confirm={deleting ? "刪除帳號" : "登出"}
        onCancel={close}
        onConfirm={() => void leave()}
      />
    </>
  );
}
