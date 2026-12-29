import { FeedbackButton } from "@/components/atoms/FeedbackButton";
import { HoverPrefetchLink } from "@/components/atoms/HoverPrefetchLink";
import { AccountMenu } from "@/components/molecules/AccountMenu";
import { OpenShareLinkButton } from "@/components/molecules/OpenShareLinkButton";
import { cn } from "@/lib/utils";
import { Link } from "next-view-transitions";
import Image from "next/image";
import { UnitSwitcher, type Sibling } from "./UnitSwitcher";

// 用 CSS 切換而不是判斷寬度：不會有 hydration 前後不一致的閃動
const FEEDBACK_LABEL = (
  <>
    <span className="sm:hidden">回饋</span>
    <span className="hidden sm:inline">使用回饋</span>
  </>
);

const LINK =
  "text-ink-soft hover:text-ink hover:bg-ink/[0.06] h-9 cursor-pointer rounded-full px-3 text-[13px] font-bold whitespace-nowrap transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97]";

export interface Crumb {
  path: string;
  title: string;
}

/**
 * 教材頁頂端的列：logo 貼左、麵包屑接在後面、操作鈕靠右。
 * 麵包屑最後一節就是本頁的 h1，所以內文不再另外放大標題。
 * 手機實心白底（小螢幕內容會從透明頂列後面透出來，糊成一團），桌機維持透明比較輕。
 * min-h 而不是 h：讓 iOS 主畫面 App 的瀏海高度加得進去，不會把內容壓扁。
 */
export const PageTitleBar = ({
  trail,
  siblings,
  actions,
  asHeading = true,
  card = false,
  compact = false,
}: {
  trail: Crumb[];
  siblings: Sibling[];
  actions?: React.ReactNode;
  /** 分類頁的 h1 是內文那個大標，這條列上就不要再出一個，否則一頁兩個 h1 */
  asHeading?: boolean;
  /** 場景鋪滿螢幕的單元：頂列是浮在場景上的圓角卡片，不佔位 */
  card?: boolean;
  /** 遊戲中操作鈕多，手機收起「首頁」與回饋（logo 一樣回首頁） */
  compact?: boolean;
}) => (
  // 底色從紙色淡到透明：內容捲到下面時不會被一條硬邊切開
  <header
    className={cn(
      "z-(--z-overlay) flex items-center gap-3 px-3",
      card
        ? "bg-card border-border fixed inset-x-3 top-[calc(env(safe-area-inset-top)+0.75rem)] min-h-14 rounded-2xl border"
        : "header-scrim sticky top-0 min-h-16 w-full pt-[env(safe-area-inset-top)] sm:px-5",
    )}
  >
    <Link
      href="/"
      prefetch={false}
      aria-label="回首頁"
      className="shrink-0 transition-transform duration-150 ease-out active:scale-[0.97]"
    >
      <Image
        src="/icons/logo-192.webp"
        alt="TeachBox100"
        width={36}
        height={36}
        className="site-logo"
        priority
      />
    </Link>

    {/* 麵包屑：對應 BreadcrumbList 結構化資料，Google 要求兩者一致，
        所以連結與文字都從 getBreadcrumbTrail 同一份資料來 */}
    <nav
      aria-label="麵包屑"
      className="min-w-0"
    >
      <ol className="flex flex-wrap items-center gap-x-1.5 text-sm">
        <li className={cn(compact && "max-sm:hidden")}>
          <HoverPrefetchLink
            href="/"
            className="text-ink-soft hover:text-ink rounded px-1 py-0.5 transition-colors duration-150"
          >
            首頁
          </HoverPrefetchLink>
        </li>
        {trail.map((crumb, i) => (
          <li
            key={crumb.path}
            className="flex min-w-0 items-center gap-x-1.5"
          >
            <span aria-hidden className={cn("text-stone select-none", compact && "max-sm:hidden")}>
              /
            </span>
            {i === trail.length - 1 ? (
              asHeading ? (
                <h1 className="text-ink min-w-0 text-sm font-bold">
                  <UnitSwitcher
                    title={crumb.title}
                    path={crumb.path}
                    siblings={siblings}
                  />
                </h1>
              ) : (
                <span className="text-ink min-w-0 text-sm font-bold">
                  <UnitSwitcher
                    title={crumb.title}
                    path={crumb.path}
                    siblings={siblings}
                  />
                </span>
              )
            ) : (
              <HoverPrefetchLink
                href={crumb.path}
                className="text-ink-soft hover:text-ink truncate rounded px-1 py-0.5 transition-colors duration-150"
              >
                {crumb.title}
              </HoverPrefetchLink>
            )}
          </li>
        ))}
      </ol>
    </nav>

    <div className="ml-auto flex shrink-0 items-center gap-0.5">
      {/* 跟一般頁的頂列同樣的入口與順序；手機放不下，「我的教材」在頭像選單裡，分享連結點了就會開 */}
      <span className={cn("contents", compact ? "max-lg:hidden" : "max-md:hidden")}>
        <Link href="/my/lessons" prefetch={false} className={cn(LINK, "inline-flex items-center")}>
          我的教材
        </Link>
        <OpenShareLinkButton className={LINK} label="使用分享連結" />
      </span>
      {/* 手機遊玩時將空間留給單元操作；回饋在進入單元前也能打開。 */}
      <span className={cn("contents", compact && "max-sm:hidden")}>
        <FeedbackButton
          label={FEEDBACK_LABEL}
          className={LINK}
        />
      </span>
      {actions && (
        <div
          className="flex items-center gap-1 min-[360px]:gap-1.5"
        >
          {actions}
        </div>
      )}
      <span className={cn("contents", compact && "max-sm:hidden")}>
        <AccountMenu className="ml-1 size-9" theme={false} />
      </span>
    </div>
  </header>
);
