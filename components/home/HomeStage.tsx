import "./generated/home-text.css";
import "./home.css";
import { OPEN_FONT } from "@/components/home/generated/open-font";
import { Wipe } from "@/components/atoms/Wipe";
import { CubeIntro, CubeIntroSwitch } from "@/components/home/CubeIntro";
import { HomeScene } from "@/components/home/HomeScene";
import { HOME_SCENE } from "@/components/home-lite/generated/scene";
import { CUBE_INTRO } from "@/components/home/intro";
import {
  CORNER_STILL,
  CORNER_STILL_TALL,
  ISLANDS,
  islandStill,
  STAGE_COLORS,
} from "@/components/home/stage";
import { Link } from "next-view-transitions";
import Image, { getImageProps } from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { preload } from "react-dom";

const vars = (values: Record<`--${string}`, string | number>) =>
  values as CSSProperties;

/**
 * 首頁的捲動舞台：開場（左邊標題、右下角一塊 3D 檯面）→ 四站 → 目錄（children）。
 * 這份 HTML 自己就看得懂、點得到（靜態圖）；3D 準備好後 HomeScene 把 data-scene 改成 ready，
 * 畫布淡入、靜態圖淡出。兩種狀態頁面一樣高，切換時不會跳。
 */
/** lite：3D 換成自己的引擎，畫布由 /home-lite 的 page 傳進來（scene）。這個模組跟著共用元件出現在每一頁，不能直接 import 引擎 */
export function HomeStage({ children, lite = false, scene }: { children: ReactNode; lite?: boolean; scene?: ReactNode }) {
  // 靜態圖只是 3D 起不來時的備援，不跟 3D 的模型搶頻寬
  const still = { alt: "", sizes: "100vw", loading: "eager", fetchPriority: "low" } as const;
  const { props: wide } = getImageProps({ ...still, src: CORNER_STILL, width: 1440, height: 900 });
  const { props: tall } = getImageProps({ ...still, src: CORNER_STILL_TALL, width: 780, height: 1688 });
  // 開場看得到的字先載好，文字才不會閃一下換字
  for (const url of ["/fonts/bungee/wordmark.woff2", OPEN_FONT])
    preload(url, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  // lite：自己的引擎，開場的場景檔在 HTML 一到就開始抓（啟動程式的 fetch 會接手這個請求）
  if (lite) preload(HOME_SCENE, { as: "fetch", crossOrigin: "anonymous", fetchPriority: "high" });
  else preload("/3d_model/home-plinth.glb", { as: "fetch", crossOrigin: "anonymous" });
  return (
    <main
      className="home"
      data-scene={lite ? "lite" : "still"}
      data-boot=""
      style={vars({
        "--open": STAGE_COLORS[0],
        "--last": STAGE_COLORS[5],
      })}
    >
      {lite ? scene : <HomeScene />}
      {CUBE_INTRO && <CubeIntro />}

      <section className="home-open" data-home="open">
        <div className="home-hero" data-home="hero">
          <h1>
            <span className="home-brand">TeachBox100</span>
            遊戲開始，
            <br />
            知識留下。
          </h1>
          <p>
            城堡戰、全線通車、教學大富翁⋯⋯
            <br />
            投影到教室前面，全班一起玩。完全免費。
          </p>
        </div>
        {/* 跟 3D 開場同構圖：橫式一張、直式一張（scripts/home-stills.mjs）。
            lite 沒有靜態圖，3D 自己 0.3 秒內出來；起不來才由 CSS 放（home.css 的 data-home-still），沒開 JS 的放 noscript 這張 */}
        {lite && (
          <noscript>
            <picture>
              <source media="(max-aspect-ratio: 13/10)" srcSet={tall.srcSet || tall.src} />
              <img {...wide} className="home-corner" alt="" />
            </picture>
          </noscript>
        )}
        {!lite && (
          <picture>
            <source media="(max-aspect-ratio: 13/10)" srcSet={tall.srcSet || tall.src} />
            <img {...wide} className="home-corner" alt="" />
          </picture>
        )}
      </section>
      {CUBE_INTRO && <CubeIntroSwitch />}

      {ISLANDS.map(({ key, path, title, slogan, enter, play, span }, i) => (
        <section
          key={key}
          className="home-stop"
          data-home="stop"
          style={vars({
            "--tall": `${span}svh`,
            "--from": STAGE_COLORS[i],
            "--to": STAGE_COLORS[i + 1],
          })}
        >
          {/* lite：島的靜態圖只給 3D 起不來的瀏覽器（home.css 的 data-home-still 才用 --still），一般瀏覽器不下載 */}
          <div className="home-pin" style={lite ? vars({ "--still": `url("${islandStill(key)}")` }) : undefined}>
            {/* lite 沒有圖，但要留同樣寬的位置，文字才會在同一邊 */}
            {lite && <div className="home-still" aria-hidden />}
            {!lite && (
              <Image
                className="home-still"
                src={islandStill(key)}
                alt=""
                width={1000}
                height={1000}
                sizes="(max-aspect-ratio: 4/5) 100vw, 55vw"
              />
            )}
            <div className="home-copy" data-home="copy">
              <h2>{title}</h2>
              <p>{slogan}</p>
              <div className="home-acts">
                <Link href={path} className="home-go">
                  {enter}
                </Link>
                <button type="button" className="home-try" data-play={i}>
                  {play}
                </button>
              </div>
            </div>
          </div>
        </section>
      ))}

      {children}
      <Wipe className="home-wipe" />
    </main>
  );
}
