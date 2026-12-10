import "./generated/home-text.css";
import "./home.css";
import { OPEN_FONT } from "@/components/home/generated/open-font";
import { Wipe } from "@/components/atoms/Wipe";
import { CubeIntro, CubeIntroSwitch } from "@/components/home/CubeIntro";
import { HomeScene } from "@/components/home/HomeScene";
import {
  ISLANDS,
  ISLAND_SIZES,
  islandStill,
  STAGE_COLORS,
  STILL_MARGIN,
  TALL_LIMIT,
  WIDE_LIMIT,
} from "@/components/home/stage";
import { Link } from "next-view-transitions";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { preload } from "react-dom";

const vars = (values: Record<`--${string}`, string | number>) =>
  values as CSSProperties;

/**
 * 首頁的捲動舞台：開場四座島 → 四站 → 目錄（children）。
 * 這份 HTML 自己就看得懂、點得到（靜態圖）；3D 準備好後 HomeScene 把 data-scene 改成 ready，
 * 畫布淡入、靜態圖淡出。兩種狀態頁面一樣高，切換時不會跳。
 */
export function HomeStage({ children }: { children: ReactNode }) {
  // 開場看得到的字先載好，文字才不會閃一下換字
  for (const url of ["/fonts/bungee/wordmark.woff2", OPEN_FONT])
    preload(url, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  return (
    <main
      className="home"
      data-scene="still"
      style={vars({
        "--open": STAGE_COLORS[0],
        "--last": STAGE_COLORS[5],
        "--margin": STILL_MARGIN,
        "--wide-limit": `${WIDE_LIMIT * 100}svh`,
        "--tall-limit": `${TALL_LIMIT * 100}svh`,
      })}
    >
      <HomeScene />
      <CubeIntro />

      <section className="home-open" data-home="open">
        <div className="home-hero" data-home="hero">
          <h1>TeachBox100</h1>
          <p>遊戲開始，知識留下</p>
        </div>
        {ISLANDS.map(({ key, path, title, wide, tall, labelAt }) => (
          <Link
            key={key}
            href={path}
            // 四個單元頁一次預載會跟 3D 搶頻寬，等 3D 好了由 HomeScene 預載
            prefetch={false}
            className="home-isle"
            style={vars({
              "--wx": wide.x,
              "--wy": wide.y,
              "--ww": wide.w,
              "--tx": tall.x,
              "--ty": tall.y,
              "--tw": tall.w,
              "--label": `${labelAt * 100}%`,
            })}
          >
            <Image
              src={islandStill(key)}
              alt=""
              width={1000}
              height={1000}
              sizes={ISLAND_SIZES}
              loading="eager"
            />
            <span className="home-label" data-home="label">
              {title}
            </span>
          </Link>
        ))}
      </section>
      <CubeIntroSwitch />

      {ISLANDS.map(({ key, path, title, slogan, enter, play }, i) => (
        <section
          key={key}
          className="home-stop"
          data-home="stop"
          style={vars({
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
