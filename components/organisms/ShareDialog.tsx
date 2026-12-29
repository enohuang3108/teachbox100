"use client";

import { pages } from "@/app/pages.config";
import { LinkCard, SHARED_OUT, tooOften, type LinkState } from "@/components/organisms/LinkCard";
import { ShareAsLesson } from "@/components/organisms/LessonShare";
import { useSync, useSyncState } from "@/lib/library/state";
import { track } from "@/lib/track";
import { SHARE_MAX_HASH } from "@/lib/share/codec";
import {
  encodeFor,
  questionsIn,
  prepareFor,
  type ShareConfig,
  type ShareUnit,
} from "@/lib/share/units";
import { useCallback, useEffect, useRef, useState } from "react";

// 會超過上限的只有翻牌照片（已先壓到最小一級），講具體原因老師才知道要改什麼
const tooLargeReason = (unit: ShareUnit) =>
  unit === "memory" ? "圖片過大，請減少照片再分享" : "內容過大，請減少題目再分享";

async function createLink({ unit, setup }: ShareConfig): Promise<LinkState> {
  const tooLarge: LinkState = { state: "failed", reason: tooLargeReason(unit), retry: false };
  try {
    const hash = await encodeFor(unit, await prepareFor(unit, setup as never));
    // 已知放不下就不打 API，省一次往返與次數額度
    if (hash.length > SHARE_MAX_HASH) return tooLarge;
    const res = await fetch("/api/share", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ unit, hash }),
    });
    if (res.status === 413) return tooLarge;
    if (res.status === 429) {
      const { error, wait = 60 } = (await res.json()) as { error: string; wait?: number };
      return error === "day" ? { state: "failed", reason: SHARED_OUT, retry: false } : tooOften(wait);
    }
    if (!res.ok) throw new Error(String(res.status));
    const { id, expiresAt } = (await res.json()) as { id: string; expiresAt: number };
    return { state: "ok", url: `${location.origin}/s/${id}`, expiresAt };
  } catch {
    return { state: "failed", reason: "連結沒有產生，請檢查網路再試一次", retry: true };
  }
}

/** 設定卡與課程清單的「分享課程」。登入後是那堂課自己的連結，收得回來 */
export function ShareDialog(props: { share: ShareConfig; title?: string; onClose: () => void }) {
  // 視窗開著時登入狀態變了也不換，免得同一次分享做兩遍
  const [own, setOwn] = useState(() => useSyncState.getState().user !== null && useSync.getState().status !== "expired");
  const copy = useCallback(() => setOwn(false), []);
  return own ? <ShareAsLesson share={props.share} onCopy={copy} onClose={props.onClose} /> : <ShareCopy {...props} />;
}

/**
 * 沒登入：連結傳出去就收不回來，一年後失效。
 * 按分享才掛載（`{open && <ShareDialog />}`）：掛載時編碼、建連結，
 * 每次打開都是新的狀態，沒按分享就不佔資料庫。
 */
function ShareCopy({
  share,
  title,
  onClose,
}: {
  share: ShareConfig;
  /** 課程的名稱；從設定卡分享的還沒取名字，用單元名稱 */
  title?: string;
  onClose: () => void;
}) {
  const [link, setLink] = useState<LinkState>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const started = useRef(-1);
  // 取打開那一刻的設定；視窗開著時設定不會變
  const [snapshot] = useState(share);

  const questions = questionsIn(snapshot.setup);

  useEffect(() => track("share", { unit: snapshot.unit }), [snapshot]);

  useEffect(() => {
    // 開發模式的 effect 會跑兩次：同一次嘗試只送一次，不然一下就把一分鐘的次數用完
    if (started.current === attempt) return;
    started.current = attempt;
    void createLink(snapshot).then(setLink);
  }, [snapshot, attempt]);

  function retry() {
    setLink({ state: "loading" });
    setAttempt((n) => n + 1);
  }

  return (
    <LinkCard
      title={title ?? pages[snapshot.unit].title}
      unit={snapshot.unit}
      bank={questions?.questions ? questions.title || "自訂題庫" : undefined}
      link={link}
      onRetry={retry}
      onClose={onClose}
    />
  );
}
