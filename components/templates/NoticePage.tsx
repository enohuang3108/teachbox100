import { STAGE_COLORS } from "@/components/home/stage";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

const BUTTON = "inline-flex h-12 cursor-pointer items-center rounded-full px-6 text-base font-extrabold transition-[background-color,transform] active:scale-[0.97]";
export const NOTICE_PRIMARY = `${BUTTON} bg-ink text-paper hover:bg-ink/85`;
export const NOTICE_SECONDARY = `${BUTTON} bg-paper text-ink ring-ink/15 hover:bg-sand ring-1`;

/** 走不下去的頁面：一張圖、發生什麼事、下一步。找不到頁面、失效的分享連結、離線、整頁壞掉共用；沒給 actions 就是回首頁 */
export function NoticePage({ image, title, children, actions }: { image: string; title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 px-5 text-center" style={{ backgroundColor: STAGE_COLORS[0] }}>
      {/* unoptimized：離線時只拿得到原檔 */}
      <Image src={image} alt="" width={640} height={480} unoptimized priority className="h-auto w-56" />
      <h1 className="text-h1 text-ink">{title}</h1>
      <p className="text-body-lg text-muted-foreground text-balance">{children}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        {actions ?? (
          <Link href="/" className={NOTICE_PRIMARY}>
            回首頁
          </Link>
        )}
      </div>
    </main>
  );
}
