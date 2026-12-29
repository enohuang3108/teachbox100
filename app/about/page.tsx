import { STAGE_COLORS } from "@/components/home/stage";
import { UnitFont } from "@/components/templates/UnitFont";
import { AUTHOR, REPO_URL, getOrganizationSchema } from "@/lib/jsonld";
import { plainMetadata } from "@/lib/seo";
import Image from "next/image";
import Link from "next/link";

export const metadata = plainMetadata({
  title: "關於我們",
  description:
    "教學箱子是由 Eno Huang 獨立開發的免費國小生活技能互動教材，2025 年上線，涵蓋新臺幣、時鐘與課堂遊戲工具，不需註冊、可離線使用，原始碼公開。",
  path: "/about",
});

const KINDS = [
  { title: "遊戲", cover: "quiz-cannon", text: "城堡戰、全線通車、教學大富翁。換上自己的題庫，任何科目都能拿來複習。" },
  { title: "教學", cover: "clock-current-time", text: "認識新臺幣、學習讀時鐘、九九乘法。可以一直出新題，孩子照自己的步調練。" },
  { title: "工具", cover: "wheel-v2", text: "抽籤轉盤、計分板、計時器、噪音計。投影到教室前面就能用。" },
];
const LINK = "text-ink font-bold underline underline-offset-4";

export default function AboutPage() {
  return (
    <main className="text-ink min-h-svh" style={{ backgroundColor: STAGE_COLORS[0] }}>
      <UnitFont />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(getOrganizationSchema()) }} />
      <article className="mx-auto w-full max-w-3xl px-4 pt-6 pb-20 md:px-8 md:pt-28">
        <h1 className="text-hero">關於教學箱子</h1>
        <p className="text-body-lg text-ink-soft mt-4">
          一套放在瀏覽器裡的免費教材。老師或家長打開網頁就能用，不用註冊，也不用安裝。加入主畫面之後，教室網路不穩也能離線使用。
        </p>

        <ul className="mt-10 grid gap-4 sm:grid-cols-3">
          {KINDS.map(({ title, cover, text }) => (
            <li key={title} className="bg-card border-border flex items-center gap-4 rounded-2xl border p-4 sm:flex-col sm:items-stretch sm:gap-2 sm:p-5">
              <Image src={`/images/covers/cutout/${cover}.webp`} alt="" width={640} height={480} sizes="220px" className="h-auto w-28 shrink-0 sm:w-full" />
              <div>
                <h2 className="text-h3">{title}</h2>
                <p className="text-body text-ink-soft mt-1">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <Link href="/#games" className="bg-ink text-paper hover:bg-ink/85 mt-6 inline-flex h-12 items-center rounded-full px-6 text-base font-extrabold transition-[background-color,transform] active:scale-[0.97]">
          找教具
        </Link>

        <h2 className="text-h2 mt-12">特教班也能用</h2>
        <p className="text-body-lg text-ink-soft mt-3">
          特教班常拿這套教材上生活數學和生活自理課。按鈕刻意做得大、回饋做得清楚，金額上限和難度老師都能調。
        </p>

        <h2 className="text-h2 mt-12">誰在做這件事</h2>
        <div className="mt-3 flex items-start gap-5">
          <Image src="/images/mascot/barkley-lying.webp" alt="" width={160} height={160} className="size-20 shrink-0 object-contain" />
          <p className="text-body-lg text-ink-soft">
            由軟體工程師{" "}
            <a href={AUTHOR.github} className={LINK} rel="me">
              {AUTHOR.name}
            </a>{" "}
            獨立開發與維護，2025 年 4 月上線。所有原始碼公開在{" "}
            <a href={REPO_URL} className={LINK}>
              GitHub
            </a>
            ，教材裡的錯誤、想要的新單元，都歡迎到那裡留言。旁邊這隻狗狗叫阿黃，是全站的吉祥物。
          </p>
        </div>

        <h2 className="text-h2 mt-12">引用與授權</h2>
        <p className="text-body-lg text-ink-soft mt-3">教材可以自由用在課堂、教案和文章裡，引用時請附上網址。</p>
      </article>
    </main>
  );
}
