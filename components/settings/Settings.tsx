"use client";

import { Switch } from "@/components/atoms/shadcn/switch";
import { SignInButton, useAccount } from "@/components/my/Account";
import { MaskedEmail } from "@/components/my/MaskedEmail";
import { SIDE_ACTION, SideRow } from "@/components/my/SideRow";
import { ASSIST_TITLE, SpeechSettings } from "@/components/organisms/SpeechSettings";
import { ThemePicker } from "@/components/settings/ThemePicker";
import { setAssist } from "@/lib/assist-defaults";
import { askLeave } from "@/lib/library/sync";
import { useSpeechStore } from "@/lib/questions/speech";
import { cn } from "@/lib/utils";
import { useZhuyinPreferences } from "@/lib/zhuyin";
import * as Tabs from "@radix-ui/react-tabs";
import { LogOut } from "lucide-react";
import { useSyncExternalStore } from "react";

const CARD = "bg-paper ring-ink/10 rounded-2xl ring-1";

/** 每個單元「輔助」的起點：單元自己改過的不受影響 */
function AssistSection() {
  const speech = useSpeechStore();
  const zhuyin = useZhuyinPreferences((s) => s.byDefault);
  return (
    <div className="space-y-4">
      <div className={cn(CARD, "p-5 md:p-6")}>
        <SpeechSettings
          value={speech}
          onChange={({ voiceURI, ...patch }) => {
            // 每台裝置有的聲音不同，只記在這台
            if (voiceURI !== undefined) useSpeechStore.setState({ voiceURI });
            else setAssist(patch);
          }}
        />
      </div>
      <label className={cn(CARD, "flex cursor-pointer items-center justify-between gap-4 p-5 md:p-6")}>
        <span className={ASSIST_TITLE}>顯示注音</span>
        <Switch checked={zhuyin} onCheckedChange={(on) => setAssist({ zhuyin: on })} />
      </label>
    </div>
  );
}

const TABS = [
  { key: "theme", label: "主題", Content: ThemePicker },
  { key: "account", label: "帳號", Content: AccountSection },
  { key: "assist", label: "預設輔助設定", Content: AssistSection },
];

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
        <Tabs.Root defaultValue="theme">
          {/* 跟「我的教材」的分頁同一套長相 */}
          <Tabs.List aria-label="設定" className="bg-sand mt-5 inline-flex rounded-full p-[3px]">
            {TABS.map(({ key, label }) => (
              <Tabs.Trigger
                key={key}
                value={key}
                className="duration-hover focus-visible:ring-ring data-[state=active]:bg-ink data-[state=active]:text-paper data-[state=inactive]:hover:bg-ink/8 flex h-11 cursor-pointer items-center rounded-full px-4 text-base font-extrabold whitespace-nowrap transition-[background-color,color,transform] outline-none focus-visible:ring-2 active:scale-[0.97] min-[420px]:px-5"
              >
                {label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {TABS.map(({ key, Content }) => (
            <Tabs.Content key={key} value={key} className="mt-8 outline-none">
              <Content />
            </Tabs.Content>
          ))}
        </Tabs.Root>
      )}
    </div>
  );
}
