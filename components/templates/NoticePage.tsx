import Image from "next/image";
import Link from "next/link";

const BUTTON = "inline-flex h-12 items-center rounded-full px-6 text-base font-extrabold transition-[background-color,transform] active:scale-[0.97]";

/** 走不下去的頁面：一張圖、發生什麼事、下一步。找不到頁面與失效的分享連結共用 */
export function NoticePage({ image, title, children, findTools = false }: { image: string; title: string; children: string; findTools?: boolean }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col items-center justify-center gap-4 px-5 text-center">
      <Image src={image} alt="" width={320} height={240} priority className="h-auto w-56" />
      <h1 className="text-h1 text-ink">{title}</h1>
      <p className="text-body-lg text-muted-foreground">{children}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <Link href="/" className={`${BUTTON} bg-ink text-paper hover:bg-ink/85`}>
          回首頁
        </Link>
        {findTools && (
          <Link href="/#games" className={`${BUTTON} bg-paper text-ink ring-ink/15 hover:bg-sand ring-1`}>
            找教具
          </Link>
        )}
      </div>
    </main>
  );
}
