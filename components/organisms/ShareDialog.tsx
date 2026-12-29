"use client";

import { pages } from "@/app/pages.config";
import { LinkCard, type LinkState } from "@/components/organisms/LinkCard";
import { track } from "@/lib/track";
import { SHARE_MAX_HASH } from "@/lib/share/codec";
import {
  encodeFor,
  questionsIn,
  prepareFor,
  type ShareConfig,
  type ShareUnit,
} from "@/lib/share/units";
import { useEffect, useState } from "react";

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
      const { error } = (await res.json()) as { error: string };
      return error === "day"
        ? { state: "failed", reason: "今天的分享量用完了，請明天再試", retry: false }
        : { state: "failed", reason: "分享太頻繁，請一分鐘後再試", retry: true };
    }
    if (!res.ok) throw new Error(String(res.status));
    const { id, expiresAt } = (await res.json()) as { id: string; expiresAt: number };
    return { state: "ok", url: `${location.origin}/s/${id}`, expiresAt };
  } catch {
    return { state: "failed", reason: "連結沒有產生，請檢查網路再試一次", retry: true };
  }
}

/**
 * 按分享才掛載（`{open && <ShareDialog />}`）：掛載時編碼、建連結，
 * 每次打開都是新的狀態，沒按分享就不佔資料庫。
 */
export function ShareDialog({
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
  // 取打開那一刻的設定；視窗開著時設定不會變
  const [snapshot] = useState(share);

  const questions = questionsIn(snapshot.setup);
  const bank = questions && (questions.questions ? questions.title || "自訂題庫" : "示範題庫");

  useEffect(() => track("share", { unit: snapshot.unit }), [snapshot]);

  useEffect(() => {
    let alive = true;
    void createLink(snapshot).then((next) => alive && setLink(next));
    return () => {
      alive = false;
    };
  }, [snapshot, attempt]);

  function retry() {
    setLink({ state: "loading" });
    setAttempt((n) => n + 1);
  }

  return (
    <LinkCard
      title={title ?? pages[snapshot.unit].title}
      detail={[title && pages[snapshot.unit].title, bank && `題庫：${bank}`].filter(Boolean).join("・") || "打開連結會帶入現在的設定"}
      link={link}
      onRetry={retry}
      onClose={onClose}
    />
  );
}
