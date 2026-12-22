"use client";

import World from "@/components/practice/World";
import { useSyncExternalStore } from "react";
import type { IntroSceneProps } from "./MoneyGallery";
import { introPlace } from "./place";

const WIDE = introPlace(false);
const TALL = introPlace(true);
const upright = () => window.matchMedia("(orientation: portrait)");
const subscribe = (notify: () => void) => {
  const query = upright();
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

/** three.js 版，只在開發時的 /three/coin-intro 用。直的螢幕一排掛兩張畫、橫的掛三張；轉向時整間重蓋（換 key） */
export default function IntroWorld({ view, ...props }: IntroSceneProps) {
  const tall = useSyncExternalStore(subscribe, () => upright().matches);
  return <World key={tall ? "tall" : "wide"} {...props} shot={view.value === null ? "all" : String(view.value)} place={tall ? TALL : WIDE} state={view} />;
}
