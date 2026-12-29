"use client";

import { GoogleMark } from "@/components/atoms/GoogleMark";
import { useSync, useSyncState } from "@/lib/library/state";
import { maskEmail } from "@/lib/library/mask-email";
import { cn } from "@/lib/utils";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { FolderOpen, LogOut, Settings, ShieldCheck, UserRound } from "lucide-react";
import { Link } from "next-view-transitions";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

const ITEM = "data-highlighted:bg-sand flex h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-base font-bold outline-none [&>svg]:size-5 [&>svg]:shrink-0";
// 頂列每頁都有，同步引擎按了才載
const engine = () => import("@/lib/library/sync");

/** 頂列最右邊的頭像：沒登入是登入 Google，登入後是帳號 */
export function AccountMenu({ className }: { className: string }) {
  const saved = useSyncState((s) => s.user);
  const expired = useSync((s) => s.status === "expired");
  // 登入狀態存在瀏覽器，server 畫的時候還不知道
  const ready = useSyncExternalStore(() => () => {}, () => true, () => false);
  const user = ready ? saved : null;
  const [broken, setBroken] = useState(false);

  const signIn = () =>
    engine()
      .then((m) => m.signIn())
      .catch(() => toast.error("現在連不上登入服務，請稍後再試"));
  const leave = () => void engine().then((m) => m.askLeave("out"));

  return (
    // 打開時順便同步：配色在別台換過就跟上。modal={false} 首頁場景才會繼續動
    <Menu.Root modal={false} onOpenChange={(open) => open && user && void engine().then((m) => m.watch())}>
      <Menu.Trigger
        aria-label={user ? `帳號：${user.email}${expired ? "，登入過期" : ""}` : "登入"}
        className={cn(
          "bg-paper text-ink ring-ink/15 hover:bg-sand duration-hover focus-visible:ring-ring grid shrink-0 cursor-pointer place-items-center overflow-hidden rounded-full ring-1 transition-[background-color,transform] ease-out outline-none focus-visible:ring-2 active:scale-[0.97]",
          // 過期的提醒只跳一次，之後看這一圈
          user && expired && "ring-warning ring-[3px]",
          className,
        )}
      >
        {!user ? (
          <UserRound className="size-5" aria-hidden />
        ) : user.image && !broken ? (
          // 大頭貼在 Google 的主機，不把老師在看哪一頁告訴它
          <img src={user.image} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="size-full object-cover" />
        ) : (
          <span className="bg-ink text-paper grid size-full place-items-center text-sm font-extrabold" aria-hidden>
            {Array.from(user.name || user.email)[0]?.toUpperCase()}
          </span>
        )}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className="bg-paper text-ink ring-ink/10 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 z-(--z-modal) w-72 max-w-[calc(100vw-1.5rem)] origin-(--radix-dropdown-menu-content-transform-origin) rounded-2xl p-1.5 shadow-lg ring-1 duration-150 ease-out motion-reduce:animate-none"
        >
          {user ? (
            <p className="px-3 pt-2 pb-2.5">
              <span className="block truncate text-base font-extrabold">{user.name}</span>
              <span className="text-muted-foreground block truncate text-sm">{maskEmail(user.email)}</span>
              {expired && <span className="text-warning-ink mt-1 block text-sm font-bold">登入過期，改動先存在這台裝置</span>}
            </p>
          ) : (
            <p className="text-ink-soft px-3 pt-2 pb-2.5 text-sm leading-[1.7]">題庫會放進共享題庫，可以改成只有自己。</p>
          )}
          {(!user || expired) && (
            <Menu.Item onSelect={() => void signIn()} className={ITEM}>
              <GoogleMark />
              {user ? "重新登入" : "登入 Google 同步教材"}
            </Menu.Item>
          )}
          <Menu.Item asChild className={ITEM}>
            <Link href="/my/lessons" prefetch={false}>
              <FolderOpen aria-hidden />
              我的教材
            </Link>
          </Menu.Item>
          <Menu.Item asChild className={ITEM}>
            <Link href="/my/settings" prefetch={false}>
              <Settings aria-hidden />
              設定
            </Link>
          </Menu.Item>
          <Menu.Item asChild className={ITEM}>
            <Link href="/privacy" prefetch={false}>
              <ShieldCheck aria-hidden />
              隱私權說明
            </Link>
          </Menu.Item>
          {user && (
            <>
              <Menu.Separator className="bg-ink/10 mx-3 my-1.5 h-px" />
              <Menu.Item onSelect={leave} className={ITEM}>
                <LogOut aria-hidden />
                登出
              </Menu.Item>
            </>
          )}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
