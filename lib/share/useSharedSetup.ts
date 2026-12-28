"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { SHARE_KEY } from "./codec";
import { shareRefFrom } from "./short-code";
import { decodeFor, type SetupOf, type ShareUnit } from "./units";

const dateLabel = (ms: number) =>
  new Date(ms).toLocaleDateString("zh-TW", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

/** 找不到回 null；連不上會丟錯 */
async function fetchShare<K extends ShareUnit>(unit: K, id: string) {
  const res = await fetch(`/api/share/${id}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(String(res.status));
  const share = (await res.json()) as { unit: string; hash: string; expiresAt: number };
  const setup = share.unit === unit ? await decodeFor(unit, share.hash) : null;
  return setup && { setup, expiresAt: share.expiresAt };
}

/**
 * 網址帶著這個單元的分享設定時，交給 apply 寫進 store 並打開設定視窗，
 * 再跳 toast、清掉網址上的 hash（重新整理不會又蓋掉一次）。
 * `#share=<代碼>` 是 /s/<代碼> 導過來的；`#setup=` 是 2026-12 以前的完整連結，內容就在網址裡、沒有期限。
 */
export function useSharedSetup<K extends ShareUnit>(
  unit: K,
  apply: (setup: SetupOf<K>) => void,
) {
  // 不用 useEffectEvent：Next 15 內建的 React 沒有它，build 過得了、執行時才 500
  const applyRef = useRef(apply);
  const hashRef = useRef<string | null>(null);
  useEffect(() => {
    applyRef.current = apply;
  });

  useEffect(() => {
    let alive = true;
    const clearHash = () => history.replaceState(null, "", location.pathname);
    const loaded = (setup: SetupOf<K>, expiresAt?: number) => {
      applyRef.current(setup);
      toast.success("已載入分享連結", {
        // 預設 4 秒；設定視窗同時打開，老師視線不在提示上，留久一點
        duration: 6_000,
        description: expiresAt && `這個連結會在 ${dateLabel(expiresAt)} 過期`,
      });
    };

    // 讀了就從網址拿掉，統計與錄影才不會記到；記在 ref，dev 的 StrictMode 跑第二次時還在
    hashRef.current ??= location.hash;
    const hash = hashRef.current;
    const id = shareRefFrom(hash);
    if (id || hash.startsWith(`#${SHARE_KEY}`)) clearHash();
    if (id) {
      const open = () =>
        void fetchShare(unit, id)
          .then((share) => {
            if (!alive) return;
            if (share) loaded(share.setup, share.expiresAt);
            else toast.error("找不到這個分享連結，可能已過期");
          })
          .catch(() => {
            if (alive)
              toast.error("分享的設定沒有載入", { duration: Infinity, action: { label: "再試一次", onClick: open } });
          });
      open();
    } else {
      void decodeFor(unit, hash).then((setup) => {
        if (alive && setup) loaded(setup);
      });
    }
    return () => {
      alive = false;
    };
  }, [unit]);
}
