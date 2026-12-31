let loading: Promise<unknown> | null = null;

/**
 * 加入完整中文字型的 118 段切片清單（只是清單，用到的字才抓那一片）。畫面上固定的字都在小字型裡，
 * 用得到完整字型的是老師自己打的罕見字，所以等頁面到齊才加（ServiceWorker.tsx）；3D 畫布要寫罕見字時先等它（canvas-font.ts）。
 * 清單壓縮後 38 KB，放在 globals.css 會擋住第一次上畫面，白板條件每頁多等約 0.1 秒。
 * 用 FontFace、不要用樣式檔：頁面中途多一份樣式檔，瀏覽器會把已經載好的 @font-face 全部重設成沒載過，字會閃一下、注音要重抓。
 */
export const loadFullFont = () =>
  (loading ??= import("./generated/full-font")
    .then(({ SLICES }) => {
      for (const [url, unicodeRange] of SLICES)
        document.fonts.add(new FontFace("Chiron GoRound TC Variable", `url("${url}") format("woff2-variations")`, { weight: "200 900", display: "swap", unicodeRange }));
    })
    .catch(() => { loading = null; }));

/** 這一頁有沒有小字型（單元頁、首頁）；沒有的頁整頁的字都靠完整字型，不能等 */
export const hasSmallFont = () => [...document.fonts].some((f) => f.family.replace(/"/g, "") === "TeachBox Text");
