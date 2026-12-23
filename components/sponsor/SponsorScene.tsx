"use client";

import "./generated/font.css";
import "./sponsor.css";
import { useTheme } from "@/components/home/theme";
import { LAYOUT } from "@/components/sponsor/generated/layout";
import type { Cups } from "@/lib/sponsor";
import Image from "next/image";
import { useState, type CSSProperties, type ReactNode } from "react";

const pct = (n: number) => `${n * 100}%`;
const place = (at: { x: number; y: number; w: number; ratio: number }) => ({
  left: pct(at.x),
  top: pct(at.y),
  width: pct(at.w),
  aspectRatio: at.ratio,
});

/**
 * 首頁那座島的一角，配色跟著首頁選的季節。底圖、火車、咖啡是分開的去背圖（scripts/sponsor/shoot.mjs），
 * 鏡頭沒有透視，所以火車平移就等於沿著軌道開。
 * sponsor：選幾杯就載幾杯，away 時往右開走；thanks：從左邊開進站，away 時還沒到。
 * children 放在舞台裡，位置用百分比（感謝頁剛加入的小人）。
 */
export function SponsorScene({ page, cups, away = false, children }: { page: "sponsor" | "thanks"; cups: Cups; away?: boolean; children?: ReactNode }) {
  // 頁面是預先產生的，server 不知道現在是哪一季：等瀏覽器知道了才放圖
  const theme = useTheme();
  const [loaded, setLoaded] = useState(0);
  const count = () => setLoaded((n) => n + 1);
  const src = (kind: string) => `/images/sponsor/${kind}-${theme}.webp`;
  const train = LAYOUT.train[page];

  return (
    <div className="sponsor-view" data-page={page} data-ready={loaded >= 2 || undefined}>
      <div className="sponsor-stage">
        {theme && (
          <>
            <Image src={src(page)} alt="" width={2000} height={1875} priority onLoad={count} className="absolute inset-x-0 top-0 h-auto w-full" />
            <div
              className="sponsor-train"
              data-away={away || undefined}
              style={{ ...place(train), "--rise": LAYOUT.slope * train.ratio } as CSSProperties}
            >
              <Image src={src("train")} alt="" width={960} height={516} priority onLoad={count} className="size-full" />
              {LAYOUT.cups.map((at, i) => (
                <Image
                  key={i}
                  src={src("cup")}
                  alt=""
                  width={150}
                  height={194}
                  className="sponsor-cup"
                  data-on={i < cups || undefined}
                  style={{ ...place(at), "--i": i } as CSSProperties}
                />
              ))}
            </div>
          </>
        )}
        {children}
      </div>
    </div>
  );
}
