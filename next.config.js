/** @type {import('next').NextConfig} */
import withSerwistInit from "@serwist/next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";

// 所有 app router 頁面路徑 —— 拿來 precache，讓老師裝了 PWA（或只是逛過首頁）
// 之後，離線也能直接開任何一個單元，不必事先逐頁點過。
// 動態路由（/s/[id] 短網址）沒有固定網址，precache 不了。
const pageUrls = readdirSync("app", { recursive: true })
  // 贊助頁要連線才能付款，離線沒有用
  .filter((f) => /(^|\/)page\.tsx$/.test(f) && !f.includes("[") && !f.startsWith("sponsor/"))
  .map((f) => "/" + f.replace(/\/?page\.tsx$/, ""));

// service worker 自己、next-pwa 時代留下的殘骸、macOS 垃圾檔，都不要進 precache。
// precache 是全有全無：清單裡只要有一個抓不到，整包都不會存。
const PUBLIC_SKIP =
  /(^|\/)(sw\.js|workbox-.*\.js|fallback-.*\.js|offline-assets\.json|\..*)$/;

// public/ 底下的教材素材（3D 模型、硬幣圖、音效、Lottie）約 20MB。
//
// 這些「不」放進 precache：precache 是 service worker 一裝好就全部抓，
// 只是來看一眼的訪客會替一個他不會用到的離線功能付掉整包頻寬。
// 改成寫一份清單出來，裝成 App 的裝置才由 OfflineReadyToast 主動抓（見 app/sw.ts 的
// offline-assets 快取）。一般瀏覽的人則是開到哪抓到哪，走同一個快取。
const publicAssets = readdirSync("public", { recursive: true })
  // 共用動物按出場順序取用，安裝 App 也不整批下載。
  .filter((f) => !f.startsWith("launcher/animals/"))
  .filter((f) => !PUBLIC_SKIP.test(f) && !/^(images\/(sponsor|og)\/|fonts\/unit\/sponsor)/.test(f) && statSync(`public/${f}`).isFile())
  .map((f) => `/${f}`);

// version 用全部檔案的 hash 再 hash 一次：素材沒動就不會叫裝置重抓一次 20MB
const assetsVersion = createHash("md5")
  .update(publicAssets.map((u) => readFileSync(`public${u}`)).join(""))
  // 完整字型也由裝成 App 的裝置抓（OfflineReadyToast），套件升級要重抓
  .update(readFileSync("lib/generated/full-font.ts"))
  .update(readFileSync("node_modules/@fontsource-variable/chiron-goround-tc/package.json"))
  .digest("hex")
  .slice(0, 12);

writeFileSync(
  "public/offline-assets.json",
  JSON.stringify({ version: assetsVersion, urls: publicAssets }),
);

const homeFont = readFileSync(
  "components/home/generated/open-font.ts",
  "utf8",
).match(/"(.+)"/)[1];

const isDev = process.env.NODE_ENV === "development";

// next-pwa（不支援 Next 15）已換成現役維護的 @serwist/next。
// 快取策略改由 app/sw.ts 內的 defaultCache 提供；dev 停用避免 HMR 衝突。
const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: isDev,
  // 裝好就會抓全部頁面與程式，約 6 MB，不能跟首頁搶頻寬：什麼時候註冊見 components/atoms/ServiceWorker.tsx
  register: false,
  // 預設連上網路就重新整理整頁，上課玩到一半會被打斷。離線頁自己會打開原本的頁（app/offline/page.tsx）
  reloadOnOnline: false,
  // 全站頁面 + 離線 fallback 頁一起 precache。revision 每次 build 換一次，
  // 部署後 service worker 會重抓，不會卡在舊 HTML。
  // 注意：這個參數是「取代」public/ 的預設 glob，不是附加（見 @serwist/next 的 index.mjs）。
  // 這裡只放頁面 HTML —— 素材刻意留在外面，見上面 publicAssets 的說明。
  additionalPrecacheEntries: [
    ...pageUrls.map((url) => ({ url, revision: randomUUID() })),
    // 首頁開場的字型在 public/，網址自己帶版本
    { url: homeFont, revision: null },
    // 離線頁的圖
    { url: "/images/covers/cutout/offline.webp", revision: assetsVersion },
  ],
  // 完整中文字型的 118 片約 17 MB，只有老師自己打的罕見字才用得到：不替每個訪客抓，
  // 用到哪片抓哪片（app/sw.ts），裝成 App 的裝置才一次抓齊（OfflineReadyToast）
  manifestTransforms: [
    (entries) => ({ manifest: entries.filter((e) => !e.url.includes("/chiron-goround-tc-")), warnings: [] }),
  ],
});

const nextConfig = {
  // *.dev.tsx 的頁面只在開發時存在（app/three：three.js 版，匯出場景檔與比對畫面用），正式版不打包
  pageExtensions: ["tsx", "ts", "jsx", "js", ...(isDev ? ["dev.tsx"] : [])],
  // 讓驗證用的 build 可以輸出到別的目錄，不會蓋掉正在跑的 next dev 的 .next
  distDir: process.env.NEXT_DIST_DIR || ".next",
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    // CSS 寫進 HTML：另外抓的話會跟 3D 場景、字型搶頻寬，第一次上畫面晚約 0.1 秒。代價是直接開網址每頁多約 35 KB。只在 production 生效
    inlineCss: true,
    // 帶 "use client" 的 barrel 沒辦法 tree-shake，這個設定會改寫成逐檔匯入
    optimizePackageImports: ["@animateicons/react"],
    webpackBuildWorker: true,
    parallelServerBuildTraces: true,
    parallelServerCompiles: true,
  },
  compress: true,
  poweredByHeader: false,
  images: {
    // 素材本來就是手工壓好的 webp，再過一手 /_next/image 只會讓網址帶上寬度參數，
    // 沒辦法 precache（precache 認的是 /images/xxx.webp 這種固定路徑）。
    // 關掉最佳化換來「圖片能離線」，對教室情境划算。
    unoptimized: true,
  },
  async headers() {
    // 自己引擎的檔案（scripts/launcher/）與單元頁首屏字型（scripts/unit-fonts.py）網址都帶內容的 hash（?v=），
    // 內容變了網址就變：可以永久快取。首屏字型被兩個字型名稱引用（頁面文字與 3D 畫布），不快取的話第二次會再下載一次
    const forever = [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }];
    // 正式站前面的 Cloudflare 也會加，但 beta 與直接連 Vercel 時沒有它，所以自己帶
    const safe = [
      // 不讓別的網站把我們框起來騙點擊（刪除帳號、共享開關）
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      // 只告訴別的網站是從哪個網域來的，分享連結的代碼不帶過去。不用 same-origin：送去 PAYUNi 的表單來源會變成 null
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      // 噪音計要麥克風，其他用不到的關掉
      { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self)" },
    ];
    return [
      { source: "/:path*", headers: safe },
      { source: "/launcher/:path*", headers: forever },
      { source: "/fonts/unit/:path*", headers: forever },
    ];
  },
  async redirects() {
    // 抽籤機改版成扭蛋機後換了網址，舊網址在 Google 還有曝光，轉過去承接排名
    return [
      { source: "/draw/lottery", destination: "/draw/gacha", permanent: true },
    ];
  },
  async rewrites() {
    // Only enable PostHog rewrites if we have a PostHog key
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) {
      return [];
    }

    const posthogHost =
      process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
    const posthogStaticHost =
      process.env.NEXT_PUBLIC_POSTHOG_STATIC_HOST ||
      "https://us-assets.i.posthog.com";

    return [
      {
        source: "/ingest/static/:path*",
        destination: `${posthogStaticHost}/static/:path*`,
      },
      {
        source: "/ingest/:path*",
        destination: `${posthogHost}/:path*`,
      },
      {
        source: "/ingest/decide",
        destination: `${posthogHost}/decide`,
      },
    ];
  },
  skipTrailingSlashRedirect: true,
};

// Injected content via Sentry wizard below
export default withSentryConfig(withSerwist(nextConfig), {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: "uncle-huang",
  project: "teachbox100",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
  // This can increase your server load as well as your hosting bill.
  // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
  // side errors will fail.
  tunnelRoute: "/monitoring",

  webpack: {
    // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
    // See the following for more information:
    // https://docs.sentry.io/product/crons/
    // https://vercel.com/docs/cron-jobs
    automaticVercelMonitors: true,

    // Tree-shaking options for reducing bundle size
    treeshake: {
      // Automatically tree-shake Sentry logger statements to reduce bundle size
      removeDebugLogging: true,
    },
  },
});
