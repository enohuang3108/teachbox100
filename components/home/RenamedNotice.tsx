"use client";

import { Link } from "next-view-transitions";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/** 登出時不能清掉（lib/library/sync.ts 的 KEEP），不然又會再跳一次 */
export const RENAMED = "renamed-notice";
/** 過了這天就不用再講，整個元件可以拿掉 */
const UNTIL = new Date("2027-03-01").getTime();

/** 圖後面的天空，襯出草地與城堡 */
const SKY = "#cfe7ee";

/** 舊版沒有的東西。圖用各自的封面 */
const NEWS = [
  { image: "rail-rush", title: "三個新遊戲", text: "城堡戰、勇者大冒險、全線通車", href: "/rail-rush" },
  { image: "question-bank", title: "108 課綱題庫", text: "1 到 9 年級，7,400 題", href: "/my/shared" },
  { image: "class-roster", title: "我的名單", text: "存一次，抽籤和計分板直接選", href: "/my/rosters" },
  { image: "lesson-plan", title: "我的教材", text: "登入後，換電腦也能接著用", href: "/my/lessons" },
];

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

/** 首頁的通知：網站改名了，東西都還在。關掉就不再出現；單元頁不放，免得投影時跳出來 */
export function RenamedNotice() {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    noteReturning();
    setOpen(read() === "show" && Date.now() < UNTIL);
  }, []);
  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    // 預設會停在按鈕上，一打開就有一圈外框
    dialog.current?.focus();
  }, [open]);
  if (!open) return null;
  // 按鈕、Esc、點外面都從這裡走
  const seen = () => {
    setOpen(false);
    try {
      localStorage.setItem(RENAMED, "seen");
    } catch {
      /* 這次先關掉 */
    }
  };
  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label="TeachBox100 現在叫教學箱子"
      onClose={seen}
      onClick={(event) => event.target === event.currentTarget && seen()}
      className="bg-card text-ink backdrop:bg-ink/40 animate-in fade-in-0 zoom-in-95 m-auto max-h-[calc(100dvh-1.5rem)] w-[min(66rem,calc(100vw-1.5rem))] overflow-y-auto rounded-3xl outline-none duration-(--duration-enter) ease-out motion-reduce:animate-none"
    >
      <div className="grid md:grid-cols-[1.1fr_1fr]">
        <div className="flex items-center justify-center max-md:overflow-hidden max-md:h-[min(15rem,30dvh)]" style={{ backgroundColor: SKY }}>
          <Image src="/images/home/new-games.webp" alt="" width={960} height={960} unoptimized className="aspect-square w-full object-contain max-md:w-[min(17.5rem,36dvh)] max-md:shrink-0 md:sticky md:top-0 md:max-h-[calc(100dvh-1.5rem)] [@media(max-height:600px)]:md:self-start" />
        </div>
        <div className="flex flex-col justify-center gap-5 p-5 md:gap-6 md:p-9">
          <div>
            <p className="text-body text-ink-soft">TeachBox100 現在叫</p>
            <h2 className="text-h1 mt-1 flex items-center gap-3">
              <Image src="/icons/box.svg" alt="" width={48} height={48} unoptimized className="size-10 md:size-12" />
              教學箱子
            </h2>
            <p className="text-body text-ink-soft mt-1">你的題庫、名單和設定都還在。</p>
          </div>
          <ul className="-mx-2 grid gap-1">
            {NEWS.map(({ image, title, text, href }) => (
              <li key={title}>
                <Link href={href} prefetch={false} onClick={seen} className="hover:bg-sand focus-visible:ring-ring flex items-center gap-4 rounded-2xl px-2 py-1.5 transition-[background-color] duration-(--duration-hover) outline-none focus-visible:ring-2">
                  <Image src={`/images/covers/cutout/${image}.webp`} alt="" width={640} height={480} unoptimized className="h-12 w-16 shrink-0 object-contain md:h-15 md:w-20" />
                  <span className="min-w-0">
                    <strong className="text-h3 block">{title}</strong>
                    <span className="text-body text-ink-soft block">{text}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {/* 小螢幕要捲：按鈕一直看得到 */}
          <div className="bg-card sticky bottom-0 -my-5 grid py-5 md:-my-6 md:justify-start md:py-6">
            <button
              type="button"
              onClick={seen}
              className="bg-ink text-paper hover:bg-ink/85 focus-visible:ring-ring h-12 shrink-0 cursor-pointer rounded-full px-8 text-lg font-extrabold transition-[background-color,transform] outline-none focus-visible:ring-2 focus-visible:ring-offset-2 active:scale-[0.97]"
            >
              知道了
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
