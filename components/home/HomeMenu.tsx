"use client";

import { homeGroups } from "@/app/home.config";
import { pages } from "@/app/pages.config";
import { Dialog, DialogClose, DialogOverlay, DialogPortal, DialogTitle, DialogTrigger } from "@/components/atoms/shadcn/dialog";
import { getUnitIllustrationSrc } from "@/lib/unit-illustration";
import { Content } from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Link } from "next-view-transitions";
import Image from "next/image";
import { useEffect, useState } from "react";

/**
 * 「找教具」選單：蓋在目前畫面上，24 個單元一次全列，只有小圖和名稱。
 * 電腦三欄、圖跟著螢幕高度縮，不用捲；手機整頁、上下滑。開著時首頁的 3D 會自己停（scene.js 看 aria-hidden）
 */
export function HomeMenu({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  // 點了有筆刷轉場的單元（HomeScene）：先讓開，筆刷才看得到
  useEffect(() => {
    const close = () => setOpen(false);
    document.addEventListener("home-leave", close);
    return () => document.removeEventListener("home-leave", close);
  }, []);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={className}>找教具</DialogTrigger>
      <DialogPortal>
        <DialogOverlay className="bg-ink/45" />
        <Content
          aria-describedby={undefined}
          className="bg-paper text-ink data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 md:data-[state=closed]:zoom-out-95 md:data-[state=open]:zoom-in-95 fixed inset-0 z-(--z-modal) overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] duration-200 outline-none motion-reduce:animate-none md:inset-auto md:top-1/2 md:left-1/2 md:max-h-[calc(100svh-1.5rem)] md:w-[min(1080px,calc(100vw-3rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-3xl md:px-7 md:pb-5"
        >
          <header className="bg-paper sticky top-0 z-10 -mx-1 flex items-center justify-between px-1 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-2 md:pt-4">
            <DialogTitle className="text-h2">找教具</DialogTitle>
            <DialogClose
              aria-label="關閉選單"
              className="bg-sand focus-visible:ring-ring grid size-11 cursor-pointer place-items-center rounded-full transition-transform duration-press ease-out outline-none focus-visible:ring-4 active:scale-[0.97]"
            >
              <X className="size-5" strokeWidth={3} aria-hidden />
            </DialogClose>
          </header>
          <div className="grid gap-6 md:grid-cols-3 md:gap-5">
            {homeGroups.map((group) => (
              <section key={group.key} aria-labelledby={`menu-${group.key}`}>
                <h3 id={`menu-${group.key}`} className="text-muted-foreground mb-1.5 px-1.5 text-base font-bold">
                  {group.title}
                </h3>
                <ul className="grid grid-cols-2 gap-x-2 gap-y-1 md:grid-cols-1 md:gap-y-0">
                  {group.units.map(([key, tint]) => {
                    const src = getUnitIllustrationSrc(pages[key]);
                    return (
                      <li key={key}>
                        <Link
                          href={pages[key].path}
                          className="hover:bg-sand focus-visible:ring-ring flex items-center gap-2.5 rounded-2xl p-1.5 transition-[background-color,transform] duration-hover ease-out outline-none focus-visible:ring-4 active:scale-[0.97] md:gap-3.5 md:p-[3px]"
                        >
                          <span
                            className="grid aspect-square h-13 shrink-0 place-items-center overflow-hidden rounded-xl md:aspect-4/3 md:h-[clamp(36px,7svh,66px)]"
                            style={{ backgroundColor: tint }}
                          >
                            {key === "ultimate-password" ? (
                              <b className="text-brand-red text-3xl leading-none font-black" aria-hidden>?</b>
                            ) : (
                              <Image
                                src={src}
                                alt=""
                                width={96}
                                height={72}
                                loading="eager"
                                className={`size-full ${src.includes("/warm/") ? "object-cover" : "object-contain p-1"}`}
                              />
                            )}
                          </span>
                          <span className="text-base leading-snug font-bold md:text-lg">{pages[key].title}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </Content>
      </DialogPortal>
    </Dialog>
  );
}
