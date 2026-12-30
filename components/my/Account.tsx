"use client";

import { GoogleMark } from "@/components/atoms/GoogleMark";
import { SIDE_ACTION, SideRow } from "@/components/my/SideRow";
import { useSync, useSyncState } from "@/lib/library/state";
import { LIMITS, type Kind } from "@/lib/library/items";
import { useLessonLibrary } from "@/lib/lessons/library";
import { useQuestionLibrary } from "@/lib/questions/library";
import { useRosterLibrary } from "@/lib/rosters/library";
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

/** 遊戲設定裡題庫、名單標題旁：沒登入才有登入鈕，登入後只有沒同步成功才說。href 是「我的教材」對應的分頁 */
export function SyncButton({ href }: { href: "/my/banks" | "/my/rosters" }) {
  const { user, status } = useAccount();
  if (user && (status === "idle" || status === "syncing")) return null;
  return user && status === "failed" ? (
    <Link href={href} className="text-caption text-muted-foreground hover:text-ink shrink-0 rounded px-1 py-2">
      還沒同步
    </Link>
  ) : (
    <SignInButton label={user ? "重新登入" : "登入 Google 同步教材"} className="h-9 px-3.5 text-[13px]" />
  );
}

/** 「我的教材」左欄下面的小卡：這一頁自己的幾行，加上存了幾份、同步得怎麼樣。登出在右上角的頭像裡，刪除帳號在設定頁 */
export function Account({ what, count, max, children }: { what: string; count: string; /** 帳號最多存幾份 */ max: string; children?: ReactNode }) {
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
            <span className="text-ink min-w-0 truncate pr-3 font-bold">{user.email}</span>
          ) : (
            <span className="text-ink pr-3 font-bold">{user ? "先存在這台裝置" : "只存在這台裝置"}</span>
          )}
        </SideRow>
      </div>
      {(!user || status === "expired") && <SignInButton label={user ? "重新登入" : "登入 Google 同步教材"} className="h-12 w-full px-5 text-base" />}
      {user && over.length > 0 && <OverLimit what={what} max={max} />}
      {user && skipped > 0 && <p className="text-warning-ink">有 {skipped} 堂課這台裝置放不下，還在帳號裡。刪掉用不到的課程就會補上。</p>}
    </div>
  );
}

const KIND: Record<string, Kind> = { 課程: "lesson", 題庫: "bank", 名單: "roster" };
/** 帳號放不下的是哪幾份，怎麼補上 */
function OverLimit({ what, max }: { what: string; max: string }) {
  const { over } = useSync();
  const kind = KIND[what];
  const known = useSyncState((s) => Object.keys(s.known).filter((key) => key.startsWith(`${kind}:`)).length);
  const banks = useQuestionLibrary((s) => s.banks), rosters = useRosterLibrary((s) => s.rosters), lessons = useLessonLibrary((s) => s.lessons);
  const mine = { bank: banks, roster: rosters, lesson: lessons }[kind].filter((item) => over.includes(`${kind}:${item.id}`));
  if (!mine.length) return null;
  const names = `${mine.slice(0, 3).map((item) => `「${item.title}」`).join("")}${mine.length > 3 ? `等 ${mine.length} 份` : ""}`;
  return <p className="text-warning-ink">{known >= LIMITS[kind] ? `帳號最多存 ${max}，${names}只在這台裝置。刪掉用不到的就會補上。` : `${names}太大，只在這台裝置。`}</p>;
}
