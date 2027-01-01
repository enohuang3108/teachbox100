import { appInfo } from "@/app/pages.config";
import { INDEXABLE, SITE_URL } from "@/lib/seo";
import { loadWatchScript } from "@/lib/load-watch";
import { AppStarted } from "@/components/atoms/AppStarted";
import { AccountDialogs } from "@/components/molecules/AccountDialogs";
import { Background } from "@/components/atoms/Background";
import { AppChrome } from "@/components/molecules/AppChrome";
import { BackScrollRestoration } from "@/components/atoms/BackScrollRestoration";
import { PageTransitions } from "@/components/atoms/PageTransitions";
import { OfflineReadyToast } from "@/components/atoms/OfflineReadyToast";
import { ServiceWorker } from "@/components/atoms/ServiceWorker";
import { ZhuyinFontController } from "@/components/atoms/ZhuyinFontController";
import { WarningIcon } from "@/components/atoms/icons/warning";
import "@/styles/globals.css";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Toaster } from "sonner";
import type React from "react";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // robots.txt 只擋爬取，已經進索引的頁要靠 noindex 才會被移除
  // 搜尋結果可以用大張縮圖，沒寫的話由 Google 決定大小
  robots: INDEXABLE ? { index: true, follow: true, "max-image-preview": "large" } : { index: false, follow: false },
  // Search Console 與 Bing Webmaster 的 meta 驗證碼，沒設就不輸出
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },
  manifest: "/manifest.json",
  // 分頁列用白底圓角磚：透明背景的 icon 在深色瀏覽器介面上會整個消失
  icons: {
    icon: [
      { url: "/icons/favicon-32.png?v=2", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-512.png?v=2", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/favicon-180.png?v=2",
  },
  // template 讓各教材頁只需寫自己的標題，站名後綴集中在這裡維護
  title: {
    default: appInfo.title,
    template: `%s | ${appInfo.name}`,
  },
  description: appInfo.description,
  applicationName: appInfo.name,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: appInfo.title,
    description: appInfo.description,
    url: "/",
    siteName: appInfo.name,
    type: "website",
    locale: "zh_TW",
  },
  twitter: {
    card: "summary_large_image",
    title: appInfo.title,
    description: appInfo.description,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FDFCF8",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <PageTransitions>
      <html lang="zh-TW">
        {process.env.NODE_ENV === "production" && (
          <head>
            <script
              dangerouslySetInnerHTML={{
                __html: loadWatchScript({
                  release: process.env.VERCEL_GIT_COMMIT_SHA ?? "",
                  environment: `vercel-${process.env.VERCEL_ENV ?? "local"}`,
                }),
              }}
            />
          </head>
        )}
        {process.env.NEXT_PUBLIC_UMAMI_URL &&
          process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID && (
            <Script
              src={process.env.NEXT_PUBLIC_UMAMI_URL}
              data-website-id={process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID}
              // 只記正式站，本機與 e2e 不送
              data-domains="teachbox100.com,www.teachbox100.com"
              // 收真實使用者的 Core Web Vitals（LCP/INP/CLS/FCP/TTFB）。
              // Lighthouse 是實驗室數據，排名看的是這個。每次頁面載入會多送一筆
              // performance 事件，資料列數約翻倍，以目前流量可忽略。
              data-performance="true"
              // # 後面可能是分享代碼，拿到就看得到名單
              data-exclude-hash="true"
              strategy="afterInteractive"
            />
          )}
        {/* overflow-x-hidden：背景色球會刻意出血到畫面外，不能讓它撐出橫向捲軸 */}
        <body
          className="font-sans m-0 overflow-x-hidden p-0"
        >
          {/* 每頁 HTML 最前面都是這段，data-nosnippet 讓它不會變成搜尋結果或 AI 摘要的文字 */}
          <div data-nosnippet className="hidden noscript:block">
            <div className="fixed inset-0 bg-warning-soft z-(--z-modal) flex items-center justify-center p-4">
              <div className="max-w-md mx-auto bg-card rounded-lg shadow-lg p-6 text-center">
                <div className="mb-4">
                  <WarningIcon className="mx-auto h-12 w-12 text-warning" />
                </div>
                <h2 className="text-lg font-semibold text-foreground mb-2">
                  需要啟用 JavaScript
                </h2>
                <p className="text-muted-foreground mb-4">
                  這個網站需要 JavaScript 才能運作，請到瀏覽器設定裡開啟。
                </p>
                <p className="text-sm text-muted-foreground">
                  This application requires JavaScript to function properly.
                  Please enable JavaScript in your browser settings.
                </p>
              </div>
            </div>
          </div>
          <div className="block noscript:hidden">
            {/* PostHog 先關掉（2026-12-28）：每頁省約 190 KB。要開回來就在這裡放回 components/PostHogPageView.tsx 的 <PostHogPageView /> */}
            <AppStarted />
            <ZhuyinFontController />
            <BackScrollRestoration />
            <AppChrome />
            <AccountDialogs />
            <OfflineReadyToast />
            <ServiceWorker />
            {/* 提示一律在中間下方，不要在個別提示指定位置。手機的設定卡底列是開始鈕，要疊在它上面 */}
            <Toaster position="bottom-center" mobileOffset={{ bottom: 112 }} />
            <Background />
            {children}
          </div>
        </body>
      </html>
    </PageTransitions>
  );
}
