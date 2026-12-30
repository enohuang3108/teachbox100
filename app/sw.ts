import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { FRESH_COPY } from "@/lib/offline-assets";
import { CacheFirst, NetworkOnly, Serwist } from "serwist";

// Serwist service worker（取代 next-pwa）。__SW_MANIFEST 由建置時注入。
declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  // 一次只抓一個：第一次進站與每次改版後，這裡會在背景抓三百多個檔。預設同時抓 10 個，
  // 這時點進單元，3D 場景檔要跟它們搶網路（Firefox 核心、20 Mbps：3D 出現 0.28 → 1.27 秒，設定卡先出來、場景空著）
  precacheOptions: { concurrency: 1 },
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // 裝成 App 整批存教材時一定要問伺服器。走下面的 CacheFirst 會把裝置裡的舊檔又存回去，改版後永遠換不掉
    { matcher: ({ sameOrigin, request }) => sameOrigin && request.headers.has(FRESH_COPY), handler: new NetworkOnly() },
    // 教材素材（3D 場景與模型、圖、音效、Lottie）統一放這個快取。
    // 兩條路都會進來：一般瀏覽是開到哪抓到哪，裝成 App 則由 OfflineReadyToast
    // 一次全抓（lib/offline-assets.ts）。用同一個 cacheName，兩邊才讀得到彼此存的東西。
    // ponytail: 不設 maxEntries —— 直接寫進來的項目不會被 ExpirationPlugin
    // 記錄到，混用會讓它把沒過期的東西當成過期。素材改名多次後快取會長大，
    // 真的變成問題再換成按 version 清舊快取。
    {
      matcher: ({ sameOrigin, url }) =>
        sameOrigin &&
        // 後面那段是完整中文字型的切片（檔名帶 hash）。交給 defaultCache 的話字型只留 4 個，用過的片很快被丟掉
        /^\/((images|launcher|3d_model|sounds|lottie|icons|fonts)\/|_next\/static\/media\/chiron-goround-tc-)/.test(url.pathname),
      handler: new CacheFirst({
        cacheName: "offline-assets",
        // 頁面要的多半帶版本（monopoly.bin?v=…），裝成 App 時整批存的只有檔名。斷網又沒有那個版本，就用存好的那份
        plugins: [{ handlerDidError: async ({ request }) => (await caches.open("offline-assets")).match(new URL(request.url).pathname) }],
      }),
    },
    // 分享的內容可能有名單：共用的電腦不留。預設會把 /api 的 GET 與打開過的頁面存一天
    { matcher: ({ sameOrigin, url }) => sameOrigin && /^\/(s|api\/share)\//.test(url.pathname), handler: new NetworkOnly() },
    ...defaultCache,
  ],
  // 文件型請求（導頁）離線時回退到 /offline 頁
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();
