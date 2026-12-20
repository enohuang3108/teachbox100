import "./generated/home-text.css";
import "./home.css";
import { OPEN_FONT } from "@/components/home/generated/open-font";
import { Wipe } from "@/components/atoms/Wipe";
import { CubeIntro, CubeIntroSwitch } from "@/components/home/CubeIntro";
import { HomeScene } from "@/components/home/HomeScene";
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
export function HomeStage({ children }: { children: ReactNode }) {
  // 靜態圖只是 3D 起不來時的備援，不跟 3D 的模型搶頻寬
  const still = { alt: "", sizes: "100vw", loading: "eager", fetchPriority: "low" } as const;
  const { props: wide } = getImageProps({ ...still, src: CORNER_STILL, width: 1440, height: 900 });
  const { props: tall } = getImageProps({ ...still, src: CORNER_STILL_TALL, width: 780, height: 1688 });
  // 開場看得到的字先載好，文字才不會閃一下換字
  for (const url of ["/fonts/bungee/wordmark.woff2", OPEN_FONT])
    preload(url, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  preload("/3d_model/home-plinth.glb", { as: "fetch", crossOrigin: "anonymous" });
  return (
    <main
      className="home"
      data-scene="still"
      data-boot=""
      style={vars({
        "--open": STAGE_COLORS[0],
        "--last": STAGE_COLORS[5],
      })}
    >
      <HomeScene />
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
            城堡戰、鋪軌大作戰、教學大富翁⋯⋯
            <br />
            投影到教室前面，全班一起玩。完全免費。
          </p>
        </div>
        {/* 跟 3D 開場同構圖：橫式一張、直式一張（scripts/home-stills.mjs） */}
        <picture>
          <source media="(max-aspect-ratio: 13/10)" srcSet={tall.srcSet || tall.src} />
          <img {...wide} className="home-corner" alt="" />
        </picture>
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
          <div className="home-pin">
            <Image
              className="home-still"
              src={islandStill(key)}
              alt=""
              width={1000}
              height={1000}
              sizes="(max-aspect-ratio: 4/5) 100vw, 55vw"
            />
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
