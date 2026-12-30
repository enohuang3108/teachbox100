"use client";

import { Button } from "@/components/atoms/shadcn/button";
import type { Level } from "@/lib/library/bank-code";
import { cn } from "@/lib/utils";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, ChevronDown, Globe, Link2, Lock, QrCode } from "lucide-react";
import type { ReactNode } from "react";

/** 誰能用，題庫與課程同一套說法 */
export const LEVELS = {
  private: { label: "只有自己", icon: Lock },
  link: { label: "有連結的人", icon: Link2 },
  public: { label: "公開", icon: Globe },
} satisfies Record<Level, object>;

/** 課程裡有名單，不能公開 */
export const LESSON_LEVELS: Level[] = ["private", "link"];

/** 誰能用的選單：題庫三種，課程沒有公開。要不要先問由外面決定 */
export function AccessMenu({ name, level, levels, why = {}, busy, onPick, className }: {
  /** 給報讀軟體：哪一份 */
  name: string;
  level: Level;
  levels: Level[];
  /** 不能選的原因 */
  why?: Partial<Record<Level, string>>;
  busy?: boolean;
  onPick: (level: Level) => void;
  className?: string;
}) {
  const now = LEVELS[level];
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger
        disabled={busy}
        aria-label={`${name}：${now.label}`}
        className={cn(
          "hover:bg-sand focus-visible:ring-ring duration-hover data-[state=open]:bg-sand inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-bold whitespace-nowrap outline-none transition-[background-color,transform] ease-out focus-visible:ring-2 active:scale-[0.97] disabled:opacity-60",
          level === "private" ? "text-muted-foreground" : "text-ink",
          className,
        )}
      >
        <now.icon className="size-4" aria-hidden />
        {busy ? "處理中…" : now.label}
        <ChevronDown className="size-4 opacity-60" aria-hidden />
      </Menu.Trigger>
      {/* 編輯題庫可能開在全螢幕的遊戲裡。關閉不做動畫：淡出到一半再點，焦點會把剛打開的又關掉 */}
      <Menu.Portal container={typeof document === "undefined" ? undefined : (document.fullscreenElement as HTMLElement | null) ?? undefined}>
        <Menu.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="bg-paper text-ink ring-ink/10 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 z-(--z-modal) min-w-52 origin-(--radix-dropdown-menu-content-transform-origin) rounded-2xl p-1.5 shadow-lg ring-1 duration-150 ease-out motion-reduce:animate-none"
        >
          <Menu.RadioGroup value={level} onValueChange={(next) => next !== level && onPick(next as Level)}>
            {levels.map((key) => {
              const { label, icon: Icon } = LEVELS[key];
              return (
                <Menu.RadioItem
                  key={key}
                  value={key}
                  disabled={!!why[key]}
                  className="data-highlighted:bg-sand data-disabled:text-muted-foreground flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-1.5 text-base font-bold outline-none data-disabled:cursor-default"
                >
                  <Icon className="size-5 shrink-0" aria-hidden />
                  <span className="flex-1">
                    {label}
                    {why[key] && <Note>{why[key]}</Note>}
                  </span>
                  <Menu.ItemIndicator>
                    <Check className="size-5" aria-hidden />
                  </Menu.ItemIndicator>
                </Menu.RadioItem>
              );
            })}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
const Note = ({ children }: { children: ReactNode }) => <span className="block text-sm font-normal">{children}</span>;

/** 清單上每一份最下面那一列：左邊誰能用，右邊連結。題庫與課程同一個長相 */
export const AccessRow = ({ children, actions }: { children: ReactNode; actions?: ReactNode }) => (
  <div className="border-ink/8 flex min-h-12 w-full flex-wrap items-center gap-x-3 gap-y-1 border-t py-1.5 pr-3 pl-2 text-sm md:pl-3">
    {children}
    {actions && <span className="ml-auto flex gap-1">{actions}</span>}
  </div>
);
const ROW_ACTION = "text-ink hover:bg-sand h-9 rounded-full px-3 font-bold transition-[background-color,transform] active:scale-[0.97]";

/** 改過、別人看到的還是舊的：放在給誰用旁邊，說清楚更新的是給誰看的那一份 */
export const UPDATE = { public: "更新公開內容", link: "更新分享內容" };
export const UpdateButton = ({ level, busy, onClick }: { level: keyof typeof UPDATE; busy: boolean; onClick: () => void }) => (
  <Button variant="ghost" disabled={busy} onClick={onClick} className={cn(ROW_ACTION, "text-warning-ink")}>
    {UPDATE[level]}
  </Button>
);

/** tight：旁邊還有更新的按鈕，手機放不下字，只留圖示 */
export const QrButton = ({ title, tight, onClick }: { title: string; tight: boolean; onClick: () => void }) => (
  <Button variant="ghost" aria-label={`${title}的 QR code 與連結`} onClick={onClick} className={ROW_ACTION}>
    <QrCode className="size-4" aria-hidden />
    <span className={cn(tight && "max-sm:hidden")}>QR code</span>
  </Button>
);

/** 帳號放不下，只留在這台的 */
export const OnlyHere = () => <span className="text-warning-ink bg-warning-soft inline-block rounded-full px-2.5 py-0.5 align-middle text-sm font-bold whitespace-nowrap">只在這台</span>;
