"use client";

import { GoogleMark } from "@/components/atoms/GoogleMark";
import { MaskedEmail } from "@/components/my/MaskedEmail";
import { SIDE_ACTION, SideRow } from "@/components/my/SideRow";
import { useSync, useSyncState } from "@/lib/library/state";
import { signIn, sync, watch } from "@/lib/library/sync";
import { cn } from "@/lib/utils";
import { Link } from "next-view-transitions";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { toast } from "sonner";

export function SignInButton({ label, className }: { label: string; className?: string }) {
  const [going, setGoing] = useState(false);
  // 從 Google 按上一頁回來，瀏覽器還原的是按下去之後的樣子
  useEffect(() => {
    const back = () => setGoing(false);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  return (
    <button
      type="button"
      disabled={going}
      onClick={() => {
        setGoing(true);
        signIn().catch(() => {
          setGoing(false);
          toast.error("現在連不上登入服務，請稍後再試");
        });
      }}
      className={cn(
        "bg-paper text-ink ring-ink/15 hover:bg-sand duration-hover focus-visible:ring-ring inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-full font-extrabold whitespace-nowrap ring-1 transition-[background-color,transform] ease-out outline-none focus-visible:ring-2 active:scale-[0.97] disabled:opacity-60",
        className,
      )}
    >
      <GoogleMark />
      {going ? "前往 Google…" : label}
    </button>
  );
}

export const useAccount = () => {
  const user = useSyncState((s) => s.user);
  const { status, over } = useSync();
  // 登入狀態存在瀏覽器，server 畫的時候還不知道
  const ready = useSyncExternalStore(() => () => {}, () => true, () => false);
  useEffect(watch, []);
  return { user: ready ? user : null, status, over };
};

/** 遊戲設定裡題庫、名單標題旁的小按鈕 */
export function SyncButton() {
  const { user, status } = useAccount();
  return user && status !== "expired" ? (
    <Link href="/my/banks" className="text-caption text-muted-foreground hover:text-ink shrink-0 rounded px-1 py-2">
      {status === "syncing" ? "同步中…" : status === "failed" ? "還沒同步" : "已同步"}
    </Link>
  ) : (
    <SignInButton label={user ? "重新登入" : "登入 Google 同步教材"} className="h-9 px-3.5 text-[13px]" />
  );
}

/** 「我的教材」左欄下面的小卡：這一頁自己的幾行，加上存了幾份、同步得怎麼樣。登出在右上角的頭像裡，刪除帳號在設定頁 */
export function Account({ what, count, children }: { what: string; count: string; children?: ReactNode }) {
  const { user, status, over } = useAccount();
  const skipped = useSyncState((s) => Object.keys(s.skipped).length);
  return (
    <div className="space-y-3">
      <div className="bg-paper ring-ink/10 divide-ink/10 divide-y rounded-2xl ring-1">
        {children}
        <SideRow label={`${what}數量`}>
          <span className="text-ink pr-3 font-bold tabular-nums">{count}</span>
        </SideRow>
        <SideRow label={<span aria-live="polite">{!user ? "還沒同步" : { idle: "已同步帳號", syncing: "同步中…", failed: "還沒同步", expired: "登入過期" }[status]}</span>}>
          {user && status === "failed" ? (
            <button type="button" onClick={() => void sync()} className={SIDE_ACTION}>
              再試一次
            </button>
          ) : user && status !== "expired" ? (
            <MaskedEmail email={user.email} />
          ) : (
            <span className="text-ink pr-3 font-bold">{user ? "先存在這台裝置" : "只存在這台裝置"}</span>
          )}
        </SideRow>
      </div>
      {(!user || status === "expired") && <SignInButton label={user ? "重新登入" : "登入 Google 同步教材"} className="h-12 w-full px-5 text-base" />}
      {user && over > 0 && <p className="text-warning-ink">有 {over} 份太大或超過數量上限，只留在這台裝置。</p>}
      {user && skipped > 0 && <p className="text-warning-ink">有 {skipped} 堂課這台裝置放不下，還在帳號裡。刪掉用不到的課程就會補上。</p>}
    </div>
  );
}
