"use client";

import { SignInButton, useAccount } from "@/components/my/Account";
import { MaskedEmail } from "@/components/my/MaskedEmail";
import { SIDE_ACTION, SideRow } from "@/components/my/SideRow";
import { SpeechSettings } from "@/components/organisms/SpeechSettings";
import { ThemePicker } from "@/components/settings/ThemePicker";
import { askLeave } from "@/lib/library/sync";
import { cn } from "@/lib/utils";
import { LogOut } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";

const CARD = "bg-paper ring-ink/10 rounded-2xl ring-1";

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title} className="mt-10">
    <h2 className="text-h2 mb-4">{title}</h2>
    {children}
  </section>
);

function AccountSection() {
  const { user, status } = useAccount();
  if (!user) return <SignInButton label="登入 Google 同步教材" className="h-12 w-full px-6 text-base sm:w-auto" />;
  return (
    <>
      <div className={cn(CARD, "divide-ink/10 divide-y text-base")}>
        <SideRow label="Google 帳號">
          <MaskedEmail email={user.email} />
        </SideRow>
        <SideRow label={status === "expired" ? "登入過期" : "這台裝置"}>
          <button type="button" onClick={() => void askLeave("out")} className={SIDE_ACTION}>
            登出
            <LogOut aria-hidden />
          </button>
        </SideRow>
      </div>
      {status === "expired" && <SignInButton label="重新登入" className="mt-3 h-12 w-full px-6 text-base sm:w-auto" />}
      {/* 救不回來的，離登出遠一點；確認視窗（AccountDialogs）還要自己打字 */}
      <button
        type="button"
        onClick={() => void askLeave("delete")}
        className="text-body text-danger-ink focus-visible:ring-ring mt-12 min-h-11 cursor-pointer rounded font-bold underline decoration-1 underline-offset-4 outline-none hover:decoration-2 focus-visible:ring-2"
      >
        刪除帳號
      </button>
    </>
  );
}

/** 全站共用的設定。各個遊戲自己的規則在它的設定頁，不放這裡 */
export function Settings() {
  // 設定都存在瀏覽器，server 畫的時候還不知道
  const ready = useSyncExternalStore(() => () => {}, () => true, () => false);
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-hero">設定</h1>
      {!ready ? (
        <div className="min-h-svh" aria-busy />
      ) : (
        <>
          <Section title="主題">
            <ThemePicker />
          </Section>
          <Section title="朗讀">
            <div className={cn(CARD, "p-5 md:p-6")}>
              <SpeechSettings />
            </div>
          </Section>
          <Section title="帳號">
            <AccountSection />
          </Section>
        </>
      )}
    </div>
  );
}
