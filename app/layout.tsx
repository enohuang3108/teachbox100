import { appInfo } from "@/app/pages.config";
import { INDEXABLE, SITE_URL } from "@/lib/seo";
import { Background } from "@/components/atoms/Background";
import { AppChrome } from "@/components/molecules/AppChrome";
import { BackScrollRestoration } from "@/components/atoms/BackScrollRestoration";
import { OfflineReadyToast } from "@/components/atoms/OfflineReadyToast";
import { ZhuyinFontController } from "@/components/atoms/ZhuyinFontController";
import { WarningIcon } from "@/components/atoms/icons/warning";
import { PostHogProvider } from "@/components/PostHogProvider";
import "@/styles/globals.css";
import type { Metadata, Viewport } from "next";
import { ViewTransitions } from "next-view-transitions";
import { Noto_Sans_TC, Nunito } from "next/font/google";
import Script from "next/script";
import { Toaster } from "sonner";
import type React from "react";

// Nunito 負責拉丁字母與數字（圓潤幾何），Noto Sans TC 補中文字重
const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
  display: "swap",
});

// 中文字檔大，不預載，交給 swap 後補
const notoSansTC = Noto_Sans_TC({
  subsets: ["latin"],
  variable: "--font-noto-tc",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // robots.txt 只擋爬取，已經進索引的頁要靠 noindex 才會被移除
  robots: INDEXABLE ? undefined : { index: false, follow: false },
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
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/favicon-180.png",
  },
  // template 讓各教材頁只需寫自己的標題，站名後綴集中在這裡維護
  title: {
    default: appInfo.title,
    template: "%s | TeachBox100 台灣互動學習平台",
  },
  description: appInfo.description,
  applicationName: "TeachBox100",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: appInfo.title,
    description: appInfo.description,
    url: "/",
    siteName: "TeachBox100",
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
    <ViewTransitions>
      <html lang="zh-TW">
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
              strategy="afterInteractive"
            />
          )}
        {/* overflow-x-hidden：背景色球會刻意出血到畫面外，不能讓它撐出橫向捲軸 */}
        <body
          className={`${nunito.variable} ${notoSansTC.variable} font-sans m-0 overflow-x-hidden p-0`}
        >
          <div className="hidden noscript:block">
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
            <PostHogProvider>
              <ZhuyinFontController />
              <BackScrollRestoration />
              <AppChrome />
              <OfflineReadyToast />
              <Toaster position="bottom-right" />
              <Background />
              {children}
            </PostHogProvider>
          </div>
        </body>
      </html>
    </ViewTransitions>
  );
}
