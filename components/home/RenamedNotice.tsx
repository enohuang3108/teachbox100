"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

/** 登出時不能清掉（lib/library/sync.ts 的 KEEP），不然又會再跳一次 */
export const RENAMED = "renamed-notice";
/** 過了這天就不用再講，整個元件可以拿掉 */
const UNTIL = new Date("2027-03-01").getTime();

const read = () => {
  try {
    return localStorage.getItem(RENAMED);
  } catch {
    return "seen";
  }
};

/** 改名後第一次打開任何一頁時記下：這台以前來過才要通知，新來的不知道舊名字。每一頁都載的頂列會叫 */
export function noteReturning() {
  if (read() !== null || Date.now() > UNTIL) return;
  try {
    localStorage.setItem(RENAMED, localStorage.length > 0 ? "show" : "seen");
  } catch {
    /* 存不了就不通知 */
  }
}

/** 首頁最下面一條：網站改名了，東西都還在。按掉就不再出現；單元頁不放，免得投影時跳出來 */
export function RenamedNotice() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    noteReturning();
    setOpen(read() === "show" && Date.now() < UNTIL);
  }, []);
  if (!open) return null;
  return (
    <aside
      aria-label="網站改名"
      className="bg-paper text-ink ring-ink/10 animate-in fade-in-0 slide-in-from-bottom-4 fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-(--z-overlay) mx-auto flex max-w-[49rem] flex-wrap items-center gap-x-3 gap-y-4 rounded-2xl p-4 shadow-lg ring-1 duration-300 ease-out motion-reduce:animate-none sm:bottom-6 sm:flex-nowrap sm:gap-6 sm:p-6"
    >
      <span aria-hidden className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        <Image src="/images/home/old-logo.webp" alt="" width={72} height={72} unoptimized className="size-9 sm:size-18" />
        <span className="text-ink-soft text-lg sm:text-2xl">→</span>
        <Image src="/icons/box.svg" alt="" width={72} height={72} unoptimized className="size-9 sm:size-18" />
      </span>
      <p className="min-w-0 flex-1 text-sm leading-[1.6] sm:text-lg">
        <strong className="block text-base font-extrabold tracking-[-0.01em] sm:text-2xl">TeachBox100 改名<span className="inline-block">「教學箱子」了</span></strong>
        <span className="text-ink-soft">你的題庫、名單和設定都還在。</span>
      </p>
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          try {
            localStorage.setItem(RENAMED, "seen");
          } catch {
            /* 這次先關掉 */
          }
        }}
        className="bg-ink text-paper hover:bg-ink/85 focus-visible:ring-ring h-11 shrink-0 cursor-pointer rounded-full px-5 text-base max-sm:w-full sm:h-13 sm:px-7 sm:text-lg font-extrabold transition-[background-color,transform] outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.97]"
      >
        知道了
      </button>
    </aside>
  );
}
